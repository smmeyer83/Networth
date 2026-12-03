export function Mark({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="22" fill="none" stroke="#2a303b" strokeWidth="6" />
      <circle
        cx="32"
        cy="32"
        r="22"
        fill="none"
        stroke="#e4c48a"
        strokeWidth="6"
        strokeDasharray="62 76"
        transform="rotate(-90 32 32)"
      />
      <circle
        cx="32"
        cy="32"
        r="22"
        fill="none"
        stroke="#9dccb2"
        strokeWidth="6"
        strokeDasharray="34 104"
        strokeDashoffset="-68"
        transform="rotate(-90 32 32)"
      />
      <circle
        cx="32"
        cy="32"
        r="22"
        fill="none"
        stroke="#8eb4d4"
        strokeWidth="6"
        strokeDasharray="18 120"
        strokeDashoffset="-108"
        transform="rotate(-90 32 32)"
      />
    </svg>
  );
}
