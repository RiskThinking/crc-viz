import { useRef, useState } from "react";

const ACCEPTED = [".pmtiles", ".geojson", ".json"];

export function FileDropzone({
  file,
  onFile,
}: {
  file: File | null;
  onFile: (file: File) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const accept = (f: File | undefined) => {
    if (!f) return;
    const name = f.name.toLowerCase();
    if (!ACCEPTED.some((ext) => name.endsWith(ext))) {
      setError(`Please choose a ${ACCEPTED.join(", ")} file.`);
      return;
    }
    setError(null);
    onFile(f);
  };

  return (
    <div style={{ padding: 16 }}>
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          accept(e.dataTransfer.files[0]);
        }}
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 6,
          padding: file ? "16px 24px" : "40px 24px",
          border: `2px dashed ${dragging ? "#2563eb" : "#9ca3af"}`,
          borderRadius: 8,
          background: dragging ? "#eff6ff" : "#f9fafb",
          color: "#374151",
          fontFamily: "'Noto Sans', sans-serif",
          fontSize: 14,
          textAlign: "center",
          cursor: "pointer",
          transition: "background .15s, border-color .15s",
        }}
      >
        {file ? (
          <>
            <strong>{file.name}</strong>
            <span style={{ color: "#6b7280", fontSize: 12 }}>
              {(file.size / 1024 / 1024).toFixed(1)} MB · drop or click to
              choose another file
            </span>
          </>
        ) : (
          <>
            <span style={{ fontSize: 28 }} aria-hidden="true">
              📂
            </span>
            <strong>Drop a .pmtiles, .geojson or .json file here</strong>
            <span style={{ color: "#6b7280" }}>
              or click to browse your computer
            </span>
          </>
        )}
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED.join(",")}
          hidden
          onChange={(e) => accept(e.target.files?.[0])}
        />
      </div>
      {error && (
        <p role="alert" style={{ color: "#b91c1c", fontSize: 13 }}>
          {error}
        </p>
      )}
    </div>
  );
}
