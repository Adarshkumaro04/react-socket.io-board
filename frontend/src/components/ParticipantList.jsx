import React from "react";

/**
 * users: Array<{ name, userId, host: boolean, presenter: boolean }>
 * currentUserId: string (optional)
 */
const ParticipantList = ({ users = [], currentUserId }) => {
  // Stable sorting with useMemo
  const sortedUsers = React.useMemo(() => {
    return [...users].sort((a, b) => {
      if (a.presenter && !b.presenter) return -1;
      if (!a.presenter && b.presenter) return 1;
      if (a.host && !b.host) return -1;
      if (!a.host && b.host) return 1;
      return a.name.localeCompare(b.name);
    });
  }, [users]);

  return (
    <div
      className="participant-list grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 p-4"
      style={{ width: "100%", maxWidth: 600, margin: "0 auto" }}
    >
      {sortedUsers.map((user) => (
        <div
          key={user.userId}
          className={`flex flex-col items-center justify-center rounded-xl border shadow transition-all duration-300 ease-in-out transform
            ${user.presenter ? "border-blue-500 ring-2 ring-blue-400" : "border-gray-200"}
            ${user.userId === currentUserId ? "bg-blue-50" : "bg-white"}
          `}
        >
          <div className="flex items-center gap-2 mb-1">
            <span className="font-medium text-gray-800 truncate max-w-[80px]">{user.name}</span>

            {user.host && (
              <span title="Host" className="text-yellow-500 text-lg leading-none">
                <svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor">
                  <path d="M10 2l2.39 4.84 5.34.78-3.87 3.77.91 5.32L10 14.27l-4.77 2.51.91-5.32-3.87-3.77 5.34-.78L10 2z"/>
                </svg>
              </span>
            )}

            {user.presenter && (
              <span
                title="Presenter"
                className="px-2 py-0.5 rounded-full text-xs font-bold bg-blue-500 text-white animate-pulse"
              >
                Presenter
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};

export default ParticipantList;
