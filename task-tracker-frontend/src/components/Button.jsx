// src/components/Button.js
export default function Button({ type, onClick, label, title }) {
  const baseStyle = "px-3 py-1 rounded text-sm font-medium transition";

  const styles = {
    add: "bg-blue-500 hover:bg-blue-600 text-white",
    edit: "bg-yellow-500 hover:bg-yellow-600 text-white",
    delete: "bg-red-500 hover:bg-red-600 text-white",
  };

  return (
    <button
      onClick={onClick}
      className={`${baseStyle} ${styles[type] || "bg-gray-500"}`}
      title={title}
    >
      {label || type.charAt(0).toUpperCase() + type.slice(1)}
    </button>
  );
}