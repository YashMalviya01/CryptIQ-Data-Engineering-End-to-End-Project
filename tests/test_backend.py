import io
import json
from datetime import datetime, timezone
from unittest.mock import Mock

import pandas as pd
import pytest
from botocore.exceptions import ClientError

from dashboard.backend import publish_data as pub
from dashboard.backend.config import SNAPSHOT_RULES, GOLD_TABLES
from dashboard.backend.utils import snapshot_validator as sv
from dashboard.backend.utils.public_fields import PUBLIC_FIELD_ALLOWLISTS, public_records

NOW = '2025-01-02T00:00:00+00:00'
OLD = '2025-01-01T00:00:00+00:00'
TABLE = 'fact_coin_market'

@pytest.fixture(autouse=True)
def block_cloud(monkeypatch):
    def forbidden(*args, **kwargs):
        pytest.fail('Unexpected cloud or extraction call')
    for name in ('create_aws_session', 'verify_aws_identity', 'extract_dashboard_data'):
        monkeypatch.setattr(pub, name, forbidden)


def frame(table=TABLE, timestamp=NOW, source='new.json'):
    rule = SNAPSHOT_RULES[table]
    n = rule['expected_count'] or 3
    return pd.DataFrame({rule['unique_key']: [f'id-{i}' for i in range(n)],
                         'ingested_at': timestamp, 'source_file': source})


def test_latest_snapshot():
    df = pd.concat([frame(timestamp=OLD, source='old.json'), frame()])
    result = sv.latest_snapshot(df)
    assert len(result) == 250
    assert set(result.source_file) == {'new.json'}

@pytest.mark.parametrize('case, message', [
    ('empty', 'empty'), ('missing', 'metadata'), ('null_time', 'Missing ingestion'),
    ('blank_source', 'Missing source'), ('tie', 'Ambiguous'), ('mixed', 'Inconsistent')])
def test_bad_snapshot(case, message):
    df = frame()
    if case == 'empty': df = df.iloc[:0]
    elif case == 'missing': df = df.drop(columns='source_file')
    elif case == 'null_time': df.loc[0, 'ingested_at'] = None
    elif case == 'blank_source': df.loc[0, 'source_file'] = '  '
    elif case == 'tie': df.loc[0, 'source_file'] = 'other.json'
    elif case == 'mixed': df.loc[0, 'ingested_at'] = OLD
    with pytest.raises(ValueError, match=message): sv.latest_snapshot(df)

@pytest.mark.parametrize('value, message', [(None,'null'), ('  ','blank'), ('id-1','duplicate')])
def test_bad_keys(value, message):
    df = frame()
    df.loc[0, 'coin_id'] = value
    with pytest.raises(ValueError, match=message): sv.validate_snapshot(TABLE, df)

@pytest.mark.parametrize('kwargs, message', [
    ({'minimum_ingestion_time':'2025-01-03'}, 'stale'),
    ({'expected_source_file':'wrong.json'}, 'unexpected source'),
    ({'expected_record_count':249}, 'count mismatch'),
    ({'expected_ingested_at':'2025-01-02T00:00:00.001+00:00'}, 'timestamp mismatch')])
def test_manifest_mismatch(kwargs, message):
    with pytest.raises(ValueError, match=message): sv.validate_snapshot(TABLE, frame(), **kwargs)


def test_manifest_success():
    result = sv.validate_snapshot(TABLE, frame(), minimum_ingestion_time=OLD,
        expected_source_file='new.json', expected_record_count=250,
        expected_ingested_at='2025-01-02T00:00:00.000500+00:00')
    assert result['status'] == 'SUCCESS' and result['record_count'] == 250


def test_future_snapshot():
    with pytest.raises(ValueError, match='future'): sv.validate_snapshot(TABLE, frame(timestamp='2099-01-01'))


def test_incomplete_snapshot():
    with pytest.raises(ValueError, match='expected 250'): sv.validate_snapshot(TABLE, frame().iloc[:-1])


def gold_fixture():
    tables = {name: frame(name) for name in SNAPSHOT_RULES}
    for name, key in [('dim_coins','coin_id'),('dim_categories','category_id'),('dim_exchanges','exchange_id'),('dim_date','date_key')]:
        tables[name] = pd.DataFrame({key:['id-0']})
    tables['fact_daily_coin_performance'] = pd.DataFrame({'coin_id':['id-0'],'snapshot_date':['2025-01-02']})
    manifest = {name: {'source_file':'new.json','record_count':len(tables[name]),'ingested_at':NOW} for name in SNAPSHOT_RULES}
    return tables, manifest


def test_gold_success():
    tables, manifest = gold_fixture()
    assert len(sv.validate_gold_tables(tables, OLD, manifest)) == 5

@pytest.mark.parametrize('case, message', [('missing_table','Missing Gold'),('empty_table','Empty Gold'),('missing_manifest','table set'),('missing_timestamp','missing expected ingestion'),('bool_count','missing expected record count'),('duplicate_daily','duplicate')])
def test_gold_failure(case, message):
    tables, manifest = gold_fixture()
    if case == 'missing_table': del tables['dim_date']
    elif case == 'empty_table': tables['dim_date'] = tables['dim_date'].iloc[:0]
    elif case == 'missing_manifest': del manifest[TABLE]
    elif case == 'missing_timestamp': del manifest[TABLE]['ingested_at']
    elif case == 'bool_count': manifest[TABLE]['record_count'] = True
    elif case == 'duplicate_daily': tables['fact_daily_coin_performance'] = pd.concat([tables['fact_daily_coin_performance']]*2)
    with pytest.raises(ValueError, match=message): sv.validate_gold_tables(tables, OLD, manifest)

@pytest.mark.parametrize('dataset', list(PUBLIC_FIELD_ALLOWLISTS))
def test_public_allowlist(dataset):
    fields = PUBLIC_FIELD_ALLOWLISTS[dataset]
    df = pd.DataFrame([{**dict.fromkeys(fields, 'example'), 'source_file':'private', 'internal_debug':'private'}])
    result = public_records(df, dataset)
    assert set(result[0]) == set(fields)
    with pytest.raises(ValueError, match='missing public fields'): public_records(df.drop(columns=fields[0]), dataset)


def test_unknown_public_dataset():
    with pytest.raises(ValueError, match='Unknown public dataset'): public_records(pd.DataFrame(), 'unknown')

@pytest.mark.parametrize('records, message', [([], 'empty'), ([{}], 'missing identifier'), ([{'id':' '}], 'missing identifier'), ([{'id':'a'},{'id':'a'}], 'duplicate'), ([1], 'invalid record')])
def test_invalid_records(records, message):
    with pytest.raises(ValueError, match=message): pub.validate_dataset(records,'id','test')

@pytest.mark.parametrize('value', [float('nan'), float('inf'), float('-inf')])
def test_nonfinite_json(value):
    with pytest.raises(ValueError): pub.serialize_dashboard_data({'value':value})


def test_payload_limit(monkeypatch):
    monkeypatch.setattr(pub,'MAX_PAYLOAD_BYTES', 20)
    assert json.loads(pub.serialize_dashboard_data({'x':'ok'})) == {'x':'ok'}
    with pytest.raises(ValueError, match='exceeds limit'): pub.serialize_dashboard_data({'x':'a'*20})


def test_atomic_local_save(tmp_path, monkeypatch):
    path = tmp_path/'latest.json'
    path.write_bytes(b'old')
    monkeypatch.setattr(pub,'LOCAL_DASHBOARD_PATH',str(path))
    assert pub.save_local_json(b'new') == path
    assert path.read_bytes() == b'new'
    assert list(tmp_path.iterdir()) == [path]


def payload(timestamp=NOW):
    return json.dumps({'pipeline_monitoring':{'dataset_freshness':[
        {'table_name':name,'latest_ingestion':timestamp} for name in SNAPSHOT_RULES]}}).encode()


def s3_mock(monkeypatch, previous=OLD):
    s3 = Mock()
    if previous is None:
        s3.get_object.side_effect = ClientError({'Error':{'Code':'NoSuchKey'}},'GetObject')
    else:
        s3.get_object.return_value = {'Body':io.BytesIO(payload(previous)), 'ETag':'"old-etag"'}
    s3.put_object.return_value = {'ResponseMetadata':{'HTTPStatusCode':200},'ETag':'"new-etag"'}
    monkeypatch.setattr(pub,'create_aws_session',lambda: Mock(client=Mock(return_value=s3)))
    return s3

@pytest.mark.parametrize('previous, condition, value', [(None,'IfNoneMatch','*'),(OLD,'IfMatch','"old-etag"')])
def test_conditional_upload(monkeypatch, previous, condition, value):
    s3 = s3_mock(monkeypatch, previous)
    assert pub.publish_to_s3(payload())['status'] == 'SUCCESS'
    kwargs = s3.put_object.call_args.kwargs
    assert kwargs[condition] == value
    assert kwargs['ServerSideEncryption'] == 'AES256'
    assert kwargs['Key'] == pub.DASHBOARD_OBJECT_KEY


def test_stale_upload(monkeypatch):
    s3 = s3_mock(monkeypatch, NOW)
    with pytest.raises(ValueError, match='stale'): pub.publish_to_s3(payload(OLD))
    s3.put_object.assert_not_called()

@pytest.mark.parametrize('code', ['PreconditionFailed','ConditionalRequestConflict'])
def test_concurrent_upload(monkeypatch, code):
    s3 = s3_mock(monkeypatch)
    s3.put_object.side_effect = ClientError({'Error':{'Code':code}},'PutObject')
    with pytest.raises(ClientError): pub.publish_to_s3(payload())
    assert s3.put_object.call_count == 1


def test_read_denied(monkeypatch):
    s3 = s3_mock(monkeypatch)
    s3.get_object.side_effect = ClientError({'Error':{'Code':'AccessDenied'}},'GetObject')
    with pytest.raises(ClientError): pub.publish_to_s3(payload())
    s3.put_object.assert_not_called()

@pytest.mark.parametrize('kwargs, message', [({'upload':True},'S3 uploads require'),({'automated':True},'minimum ingestion time'),({'automated':True,'minimum_ingestion_time':OLD},'expected snapshot metadata')])
def test_publication_requires_manifest(kwargs, message):
    with pytest.raises(ValueError, match=message): pub.publish_dashboard(**kwargs)


def test_missing_dashboard_sections():
    with pytest.raises(ValueError, match='Missing dashboard sections'): pub.validate_dashboard_data({})
