import React, { useState, Dispatch, SetStateAction } from 'react';
import { ArrowUp, MessageCircle, Share, Eye, Palette, Type } from 'lucide-react';

interface RedditTitleCardProps {
  username: string;
  setUsername: Dispatch<SetStateAction<string>>;
  postTitle: string;
  setPostTitle: Dispatch<SetStateAction<string>>;
  upvotes: string;
  setUpvotes: Dispatch<SetStateAction<string>>;
  comments: string;
  setComments: Dispatch<SetStateAction<string>>;
  selectedAwards: number[];
  setSelectedAwards: Dispatch<SetStateAction<number[]>>;
  cardWidth: number;
  setCardWidth: Dispatch<SetStateAction<number>>;
  showProfilePic: boolean;
  setShowProfilePic: Dispatch<SetStateAction<boolean>>;
  profileColor: string;
  setProfileColor: Dispatch<SetStateAction<string>>;
  onSave: (titleCardData: any) => void; // Define a more specific type for titleCardData later
}

export default function RedditTitleCardCustomizer({
  username,
  setUsername,
  postTitle,
  setPostTitle,
  upvotes,
  setUpvotes,
  comments,
  setComments,
  selectedAwards,
  setSelectedAwards,
  cardWidth,
  setCardWidth,
  showProfilePic,
  setShowProfilePic,
  profileColor,
  setProfileColor,
  onSave,
}: RedditTitleCardProps) {
  // Title Card Settings
  // Remove local state as it's now passed via props
  // const [username, setUsername] = useState('Account Name');
  // const [postTitle, setPostTitle] = useState('Create your custom Reddit story');
  // const [upvotes, setUpvotes] = useState('249');
  // const [comments, setComments] = useState('57');
  const [awards, setAwards] = useState(['🟢', '🎯', '👑', '🔧', '🎖️', '⚠️', '🏆', '🎭', '👶', '🍕']);
  // const [selectedAwards, setSelectedAwards] = useState([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]); // Show all by default

  // Styling Options
  // Remove local state as it's now passed via props
  // const [cardWidth, setCardWidth] = useState(400);
  // const [showProfilePic, setShowProfilePic] = useState(true);
  // const [profileColor, setProfileColor] = useState('#FF4500'); // Reddit orange

  const availableAwards = ['🟢', '🎯', '👑', '🔧', '🎖️', '⚠️', '🏆', '🎭', '👶', '🍕', '⭐', '💎', '🥇', '🥈', '🥉', '❤️', '🔥', '💀', '🎪', '🎨'];

  const toggleAward = (index: number) => {
    if (selectedAwards.includes(index)) {
      setSelectedAwards(selectedAwards.filter(i => i !== index));
    } else {
      setSelectedAwards([...selectedAwards, index].sort());
    }
  };

  const handleSave = () => {
    const titleCardData = {
      username,
      postTitle,
      upvotes,
      comments,
      selectedAwards,
      cardWidth,
      showProfilePic,
      profileColor,
    };
    onSave(titleCardData);
  };

  // Add a Save button or call handleSave on relevant changes/unmount

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-8">
      <div className="text-center mb-8">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">Reddit Card Designer</h2>
        <p className="text-gray-600">Create cards that look exactly like Postfully</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Controls Panel */}
        <div className="space-y-6">
          <div className="bg-white rounded-lg shadow-md p-6">
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Type className="w-5 h-5" />
              Content Settings
            </h3>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Username</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="postfully.app"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Post Title</label>
                <textarea
                  value={postTitle}
                  onChange={(e) => setPostTitle(e.target.value)}
                  rows={3}
                  className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="Create your custom Reddit story"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Upvotes</label>
                  <input
                    type="text"
                    value={upvotes}
                    onChange={(e) => setUpvotes(e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="249"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Comments</label>
                  <input
                    type="text"
                    value={comments}
                    onChange={(e) => setComments(e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="57"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Profile Picture Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={profileColor}
                    onChange={(e) => setProfileColor(e.target.value)}
                    className="w-12 h-8 border border-gray-300 rounded cursor-pointer"
                  />
                  <input
                    type="text"
                    value={profileColor}
                    onChange={(e) => setProfileColor(e.target.value)}
                    className="flex-1 p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="#FF4500"
                  />
                </div>
              </div>

              <div>
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={showProfilePic}
                    onChange={(e) => setShowProfilePic(e.target.checked)}
                    className="mr-2"
                  />
                  <span className="text-sm font-medium text-gray-700">Show Profile Picture</span>
                </label>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-md p-6">
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Palette className="w-5 h-5" />
              Awards Selection
            </h3>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select Awards (Click to toggle)
                </label>
                <div className="grid grid-cols-10 gap-2">
                  {availableAwards.map((award, index) => (
                    <button
                      key={index}
                      onClick={() => toggleAward(index)}
                      className={`w-8 h-8 text-lg rounded border-2 transition-all ${
                        selectedAwards.includes(index)
                          ? 'border-blue-500 bg-blue-50 scale-110'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      {award}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Card Width: {cardWidth}px
                </label>
                <input
                  type="range"
                  min="300"
                  max="600"
                  value={cardWidth}
                  onChange={(e) => setCardWidth(parseInt(e.target.value))}
                  className="w-full"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Preview Panel */}
        <div className="space-y-6">
          <div className="bg-white rounded-lg shadow-md p-6">
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Eye className="w-5 h-5" />
              Live Preview
            </h3>

            <div className="flex justify-center">
              {/* Exact Postfully Style Card */}
              <div
                className="bg-white rounded-3xl shadow-lg border border-gray-100 p-6"
                style={{ width: `${cardWidth}px` }}
              >
                {/* Header with profile and awards */}
                <div className="flex items-center gap-3 mb-4">
                  {showProfilePic && (
                    <div
                      className="w-12 h-12 rounded-full flex items-center justify-center text-white text-xl font-bold"
                      style={{ backgroundColor: profileColor }}
                    >
                      😎
                    </div>
                  )}
                  <div className="flex-1">
                    <div className="font-semibold text-gray-900">{username}</div>
                    <div className="flex items-center gap-1 mt-1">
                      {selectedAwards.map((awardIndex) => (
                        <span key={awardIndex} className="text-sm">
                          {availableAwards[awardIndex]}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Title */}
                <div className="mb-6">
                  <h2 className="text-xl font-bold text-gray-900 leading-tight">
                    {postTitle}
                  </h2>
                </div>

                {/* Stats */}
                <div className="flex items-center gap-6 text-gray-600">
                  <div className="flex items-center gap-2">
                    <ArrowUp className="w-5 h-5" />
                    <span className="font-medium">{upvotes}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <MessageCircle className="w-5 h-5" />
                    <span className="font-medium">{comments}</span>
                  </div>

                  <div className="flex items-center gap-2 ml-auto">
                    <Share className="w-5 h-5" />
                    <span className="font-medium">Share</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Export Options */}
            <div className="mt-6 space-y-3">
              <button className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-4 rounded-lg transition-colors">
                Save Title Card Design
              </button>
              <div className="grid grid-cols-2 gap-3">
                <button className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium py-2 px-4 rounded-lg transition-colors">
                  Export PNG
                </button>
                <button className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium py-2 px-4 rounded-lg transition-colors">
                  Export SVG
                </button>
              </div>
            </div>

            {/* Quick Presets */}
            <div className="mt-6">
              <h4 className="font-medium text-gray-700 mb-3">Quick Presets</h4>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    setUsername('postfully.app');
                    setPostTitle('Create your custom Reddit story');
                    setUpvotes('249');
                    setComments('57');
                    setSelectedAwards([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
                    setProfileColor('#FF4500');
                  }}
                  className="p-3 bg-orange-100 hover:bg-orange-200 text-orange-700 rounded-lg text-sm transition-colors font-medium"
                >
                  Original Design
                </button>
                <button
                  onClick={() => {
                    setUsername('reddit_user');
                    setPostTitle('TIFU by accidentally becoming famous overnight');
                    setUpvotes('12.4k');
                    setComments('892');
                    setSelectedAwards([0, 6, 10, 11]);
                    setProfileColor('#1a82f7');
                  }}
                  className="p-3 bg-blue-100 hover:bg-blue-200 text-blue-700 rounded-lg text-sm transition-colors font-medium"
                >
                  Viral Post
                </button>
                <button
                  onClick={() => {
                    setUsername('throwaway_123');
                    setPostTitle('Something terrifying happened to me last night and I need help');
                    setUpvotes('3.2k');
                    setComments('156');
                    setSelectedAwards([2, 14, 18]);
                    setProfileColor('#7c3aed');
                  }}
                  className="p-3 bg-purple-100 hover:bg-purple-200 text-purple-700 rounded-lg text-sm transition-colors font-medium"
                >
                  Horror Story
                </button>
                <button
                  onClick={() => {
                    setUsername('wholesome_redditor');
                    setPostTitle('Update: I finally asked my crush out and...it worked!');
                    setUpvotes('5.7k');
                    setComments('342');
                    setSelectedAwards([13, 15, 6, 11]);
                    setProfileColor('#10b981');
                  }}
                  className="p-3 bg-green-100 hover:bg-green-200 text-green-700 rounded-lg text-sm transition-colors font-medium"
                >
                  Wholesome
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}