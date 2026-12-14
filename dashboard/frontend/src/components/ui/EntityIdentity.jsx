import { useEffect, useState } from "react";
import { CircleDollarSign } from "lucide-react";

function getSafeImageUrl(value) {
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }

  try {
    const url = new URL(value, window.location.origin);
    return (url.protocol === "https:" || url.protocol === "http:") &&
      url.hostname &&
      !url.username &&
      !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}

export default function EntityIdentity({
  name,
  secondary,
  secondaryFallback = "Unavailable",
  imageUrl,
  fallbackIcon: FallbackIcon = CircleDollarSign,
  className = "entity-identity",
}) {
  const safeImageUrl = getSafeImageUrl(imageUrl);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [safeImageUrl]);

  const displayName =
    typeof name === "string" && name.trim() ? name : "Unavailable";
  const displaySecondary =
    secondary === undefined
      ? null
      : typeof secondary === "string" && secondary.trim()
        ? secondary
        : secondaryFallback;

  return (
    <div className={className}>
      <span className="entity-identity-image">
        {safeImageUrl && !imageFailed ? (
          <img
            alt=""
            loading="lazy"
            onError={() => setImageFailed(true)}
            referrerPolicy="no-referrer"
            src={safeImageUrl}
          />
        ) : (
          <FallbackIcon aria-hidden="true" size={17} />
        )}
      </span>
      <span className="entity-identity-copy">
        <strong>{displayName}</strong>
        {displaySecondary !== null && <small>{displaySecondary}</small>}
      </span>
    </div>
  );
}
