import { useEffect, useState } from "react";

function ImageUpload({ onFileSelected }) {
  const [preview, setPreview] = useState("");

  const handleChange = (e) => {
    const selected = e.target.files[0];

    if (!selected) return;

    if (!selected.type.startsWith("image/")) {
      alert("Please select an image file.");
      return;
    }

    if (selected.size > 5 * 1024 * 1024) {
      alert("Image size must be below 5MB.");
      return;
    }

    setPreview(URL.createObjectURL(selected));
    onFileSelected(selected);
  };

  useEffect(() => {
    return () => {
      if (preview) {
        URL.revokeObjectURL(preview);
      }
    };
  }, [preview]);

  return (
    <div>
      <label>Project Image</label>

      <input
        type="file"
        accept="image/*"
        onChange={handleChange}
      />

      {preview && (
        <div>
          <p>Preview:</p>
          <img
            src={preview}
            alt="Project preview"
            width="180"
            style={{ borderRadius: "8px" }}
          />
        </div>
      )}
    </div>
  );
}

export default ImageUpload;