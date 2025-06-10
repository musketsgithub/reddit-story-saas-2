import React from 'react';

interface RedditTitleCardDisplayProps {
  username: string;
  postTitle: string;
  upvotes: string;
  comments: string;
  cardWidth: number;
  showProfilePic: boolean;
  profileColor: string;
  showTrophies: boolean;
}

export default function RedditTitleCardDisplay({
  username,
  postTitle,
  upvotes,
  comments,
  cardWidth,
  showProfilePic,
  profileColor,
  showTrophies,
}: RedditTitleCardDisplayProps) {
  return (
    <div className="flex items-center justify-center bg-gray-50 rounded-lg p-12">
      <div className="relative">
        <div
          data-title-card
          className="rounded-3xl shadow-lg p-8 flex flex-col justify-between overflow-hidden"
          style={{ width: cardWidth, height: 300, backgroundColor: '#FFFFFF' }}
        >
          <div className="flex items-center gap-4 mb-4">
            {showProfilePic && (
              <div
                className="w-16 h-16 rounded-full flex items-center justify-center overflow-hidden flex-shrink-0"
                style={{ backgroundColor: profileColor }}
              >
                <img
                  src="/reddit_avatar.png"
                  alt="Profile Avatar"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <div className="text-xl font-semibold text-gray-900 truncate">{username}</div>
              {showTrophies && (
                <div className="flex items-center gap-2 mt-1">
                  <img
                    src="/reddit_trophies.png"
                    alt="Reddit Trophies"
                    className="h-6 object-contain"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="flex-1 flex items-center">
            <h2 className="text-3xl font-bold text-gray-900 leading-tight line-clamp-4">
              {postTitle}
            </h2>
          </div>

          <div className="flex items-center gap-8 text-gray-600 mt-4 pt-4 border-t border-gray-100">
            <div className="flex items-center gap-2">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 11l5-5m0 0l5 5m-5-5v12" />
              </svg>
              <span className="text-lg font-medium">{upvotes}</span>
            </div>

            <div className="flex items-center gap-2">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
              <span className="text-lg font-medium">{comments}</span>
            </div>

            <div className="flex items-center gap-2 ml-auto">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
              </svg>
              <span className="text-lg font-medium">Share</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
} 