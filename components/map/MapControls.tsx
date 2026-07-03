"use client";

interface Props {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
}

const buttonStyle: React.CSSProperties = {
  width: 36,
  height: 36,
  fontSize: 18,
  background: "#1c2333",
  color: "#e6edf3",
  border: "1px solid #30363d",
  borderRadius: 6,
};

export default function MapControls({ onZoomIn, onZoomOut, onReset }: Props) {
  return (
    <div
      style={{
        position: "absolute",
        right: 16,
        bottom: 16,
        display: "flex",
        flexDirection: "column",
        gap: 6,
      }}
    >
      <button style={buttonStyle} onClick={onZoomIn} title="Zoom in">
        +
      </button>
      <button style={buttonStyle} onClick={onZoomOut} title="Zoom out">
        −
      </button>
      <button style={buttonStyle} onClick={onReset} title="Reset view">
        ⌂
      </button>
    </div>
  );
}
