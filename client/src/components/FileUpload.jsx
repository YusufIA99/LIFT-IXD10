import { useRef } from 'react';

export default function FileUpload({ onFileSelect, currentFile }) {
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      console.log('File selected:', file.name, 'Size:', file.size, 'Type:', file.type);
      onFileSelect(file);
    }
  };

  const handleRemove = () => {
    onFileSelect(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="file-upload">
      <h3>Upload Context File</h3>
      
      {!currentFile ? (
        <label className="upload-button">
          Choose File (PDF, DOCX, TXT, MD)
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.txt,.md"
            onChange={handleFileChange}
            style={{ display: 'none' }}
          />
        </label>
      ) : (
        <div className="file-selected">
          <span className="file-info">
            {currentFile.name} ({(currentFile.size / 1024).toFixed(2)} KB)
          </span>
          <button onClick={handleRemove} className="remove-file">
            Remove
          </button>
        </div>
      )}
      
      <p className="hint">Optional: Add context to AI response</p>
    </div>
  );
}
