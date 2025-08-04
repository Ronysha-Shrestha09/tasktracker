const Header = ({ onLogout }) => {
    return (
      <header className="bg-gray-800 text-white p-4 shadow-md">
        <div className="container mx-auto flex justify-between items-center">
          <h1 className="text-2xl font-bold">Task Tracker</h1>
  
          <nav>
            <ul className="flex space-x-6">
              <li>
                <a href="#" className="hover:text-gray-300">Home</a>
              </li>
              <li>
                <a href="#" className="hover:text-gray-300">Dashboard</a>
              </li>
  
              {/* Show Login & Register if NOT logged in */}
              {!localStorage.getItem("token") ? (
                <>
                  <li>
                    <a
                      href="/login"
                      onClick={(e) => {
                        e.preventDefault();
                        // This will be handled by App.js via state
                        window.location.reload(); // Optional: forces login screen
                      }}
                      className="hover:text-gray-300 font-medium"
                    >
                      Login
                    </a>
                  </li>
                  <li>
                    <a
                      href="/register"
                      onClick={(e) => {
                        e.preventDefault();
                        alert("Registration endpoint not implemented in UI. Use POST /api/auth/register via Postman or API.");
                      }}
                      className="hover:text-gray-300 font-medium"
                    >
                      Register
                    </a>
                  </li>
                </>
              ) : (
                // Show Logout if logged in
                <li>
                  <button
                    onClick={onLogout}
                    className="bg-red-600 hover:bg-red-700 px-4 py-1 rounded text-sm font-medium transition"
                  >
                    Logout
                  </button>
                </li>
              )}
            </ul>
          </nav>
        </div>
      </header>
    );
  };
  
  export default Header;