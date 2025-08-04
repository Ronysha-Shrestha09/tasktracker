// ✅ src/components/TaskList.jsx

import { useState } from "react";
import Button from "./Button";

// ✅ Move all imports to the top!
import { updateTask, deleteTask } from "../api/task"; // ← This was probably at the bottom

const TaskList = ({ tasks, onRefresh }) => {
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState("");

  const handleEdit = (task) => {
    setEditingId(task._id);
    setEditText(task.text);
  };

  const handleSaveEdit = async () => {
    if (!editText.trim() || !editingId) return;

    try {
      await updateTask(editingId, { text: editText });
      onRefresh(); // Re-fetch tasks
      setEditingId(null);
    } catch (err) {
      alert("Failed to update task: " + err.message);
    }
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditText("");
  };

  const handleDelete = async (id) => {
    if (window.confirm("Are you sure you want to delete this task?")) {
      try {
        await deleteTask(id);
        onRefresh(); // Refresh task list after delete
      } catch (err) {
        alert("Failed to delete task: " + err.message);
      }
    }
  };

  const handleToggleComplete = async (task) => {
    try {
      await updateTask(task._id, { completed: !task.completed });
      onRefresh();
    } catch (err) {
      alert("Failed to update task status");
    }
  };

  return (
    <div className="space-y-2">
      {tasks.length === 0 ? (
        <p className="text-gray-500 text-center py-4">No tasks yet. Add one above!</p>
      ) : (
        <ul className="divide-y divide-gray-200">
          {tasks.map((task) => (
            <li key={task._id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              {editingId === task._id ? (
                // Editing Mode
                <>
                  <input
                    type="text"
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    className="flex-grow p-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                    autoFocus
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={handleSaveEdit}
                      className="bg-green-500 hover:bg-green-600 text-white px-3 py-1 rounded text-sm transition"
                    >
                      Save
                    </button>
                    <button
                      onClick={handleCancelEdit}
                      className="bg-gray-400 hover:bg-gray-500 text-white px-3 py-1 rounded text-sm transition"
                    >
                      Cancel
                    </button>
                  </div>
                </>
              ) : (
                // View Mode
                <>
                  <div className="flex items-center flex-grow">
                    <input
                      type="checkbox"
                      checked={task.completed}
                      onChange={() => handleToggleComplete(task)}
                      className="h-5 w-5 text-blue-600 rounded focus:ring-blue-500"
                    />
                    <span
                      className={`ml-3 cursor-pointer ${
                        task.completed
                          ? "line-through text-gray-400 italic"
                          : "text-gray-800"
                      }`}
                      onClick={() => handleToggleComplete(task)}
                    >
                      {task.text}
                    </span>
                  </div>

                  <div className="flex gap-2 mt-2 sm:mt-0">
                    <Button type="edit" onClick={() => handleEdit(task)} title="Edit Task" />
                    <Button type="delete" onClick={() => handleDelete(task._id)} title="Delete Task" />
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default TaskList;