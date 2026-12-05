export default function ConfirmDialog({ message, onConfirm, onCancel }) {
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 max-w-sm">
        <p className="mb-4">{message}</p>
        <div className="flex justify-end gap-3">
          <button onClick={onCancel} className="px-4 py-1 border rounded">Cancel</button>
          <button onClick={onConfirm} className="px-4 py-1 bg-teal-700 text-white rounded">Continue</button>
        </div>
      </div>
    </div>
  );
}