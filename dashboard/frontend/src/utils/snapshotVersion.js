function getExtractionTime(data) {
  const extractedAt = data?.metadata?.extracted_at;
  if (typeof extractedAt !== "string" || !extractedAt.trim()) {
    return null;
  }

  const timestamp = Date.parse(extractedAt);
  return Number.isFinite(timestamp) ? timestamp : null;
}

export function shouldReplaceSnapshot(incomingData, currentData) {
  if (currentData === null) {
    return true;
  }

  const incomingTime = getExtractionTime(incomingData);
  if (incomingTime === null) {
    return false;
  }

  const currentTime = getExtractionTime(currentData);
  return currentTime === null || incomingTime > currentTime;
}
