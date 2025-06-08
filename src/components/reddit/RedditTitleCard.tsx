import React, { useState, Dispatch, SetStateAction, useRef, useEffect } from 'react';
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
  cardWidth: number;
  setCardWidth: Dispatch<SetStateAction<number>>;
  showProfilePic: boolean;
  setShowProfilePic: Dispatch<SetStateAction<boolean>>;
  profileColor: string;
  setProfileColor: Dispatch<SetStateAction<string>>;
  showTrophies: boolean;
  setShowTrophies: Dispatch<SetStateAction<boolean>>;
  onSave: (titleCardData: any) => void;
  onImageCapture?: (imageData: string) => void;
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
  cardWidth,
  setCardWidth,
  showProfilePic,
  setShowProfilePic,
  profileColor,
  setProfileColor,
  showTrophies,
  setShowTrophies,
  onSave,
  onImageCapture
}: RedditTitleCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  // Function to convert an image to base64
  const imageToBase64 = async (imgElement: HTMLImageElement): Promise<string> => {
    return new Promise((resolve, reject) => {
      const canvas = document.createElement('canvas');
      canvas.width = imgElement.naturalWidth;
      canvas.height = imgElement.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Failed to get canvas context'));
        return;
      }
      ctx.drawImage(imgElement, 0, 0);
      resolve(canvas.toDataURL('image/png'));
    });
  };

  // Function to process HTML and convert all images to base64
  const processHTML = async (element: HTMLElement): Promise<string> => {
    // Clone the element to avoid modifying the original
    const clone = element.cloneNode(true) as HTMLElement;
    
    // Convert all images to base64
    const images = clone.getElementsByTagName('img');
    for (let i = 0; i < images.length; i++) {
      const img = images[i];
      try {
        // Only convert if it's not already a data URL
        if (!img.src.startsWith('data:')) {
          const base64 = await imageToBase64(img);
          img.src = base64;
        }
      } catch (error) {
        console.error('Failed to convert image:', error);
      }
    }
    
    return clone.outerHTML;
  };

  // Function to capture the current state as an image
  const captureImage = async () => {
    if (!cardRef.current || !onImageCapture) {
      console.error('Missing required refs or callbacks');
      return null;
    }

    try {
      console.log('Attempting to capture title card as image...');
      
      // Get the HTML content of the card with processed images
      const cardElement = cardRef.current;
      const processedHtml = await processHTML(cardElement);
      
      // Get all styles applied to the document
      const styles = Array.from(document.styleSheets)
        .map(sheet => {
          try {
            return Array.from(sheet.cssRules)
              .map(rule => rule.cssText)
              .join('\n');
          } catch (e) {
            // Skip external stylesheets
            return '';
          }
        })
        .join('\n');

      // Create a complete HTML document with all necessary styles
      const fullHtml = `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <style>
              ${styles}
              /* Additional styles to ensure proper rendering */
              body {
                margin: 0;
                padding: 0;
                display: flex;
                justify-content: center;
                align-items: center;
                min-height: 100vh;
                background: white;
              }
            </style>
          </head>
          <body>
            ${processedHtml}
          </body>
        </html>
      `;

      const { width, height } = cardElement.getBoundingClientRect();
      console.log('Card dimensions:', { width, height });
      console.log('HTML length:', fullHtml.length);

      // Send to server for rendering
      const response = await fetch('/api/render-html', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          html: fullHtml,
          width: Math.ceil(width),
          height: Math.ceil(height),
          wait_time: 500 // Increased wait time to ensure styles are loaded
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        console.error('Server response:', {
          status: response.status,
          statusText: response.statusText,
          error: errorData
        });
        throw new Error(`Failed to render image: ${response.statusText}`);
      }

      // Convert the response to base64
      const blob = await response.blob();
      console.log('Received blob:', { 
        size: blob.size, 
        type: blob.type 
      });

      const reader = new FileReader();
      const imageData = await new Promise<string>((resolve, reject) => {
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = () => reject(new Error('Failed to read image data'));
        reader.readAsDataURL(blob);
      });

      console.log('Successfully captured title card image');
      onImageCapture(imageData);
      return imageData;
    } catch (error) {
      console.error('Error capturing title card image:', error);
      return null;
    }
  };

  // Make captureImage available externally
  useEffect(() => {
    if (cardRef.current) {
      (cardRef.current as any).captureImage = captureImage;
    }
  }, [username, postTitle, upvotes, comments, cardWidth, showProfilePic, profileColor]);

  const handleSave = async () => {
    const titleCardData = {
      username,
      postTitle,
      upvotes,
      comments,
      cardWidth,
      showProfilePic,
      profileColor,
      showTrophies,
    };

    onSave(titleCardData);
    await captureImage();
  };

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-8">
      <div className="text-center mb-8">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">Reddit Card Designer</h2>
        <p className="text-gray-600">Create cards that look exactly like Postfully</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        {/* Controls Panel */}
        <div className="space-y-6 xl:max-w-md">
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

              <div className="space-y-4">
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={showProfilePic}
                    onChange={(e) => setShowProfilePic(e.target.checked)}
                    className="mr-2"
                  />
                  <span className="text-sm font-medium text-gray-700">Show Profile Picture</span>
                </label>

                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={showTrophies}
                    onChange={(e) => setShowTrophies(e.target.checked)}
                    className="mr-2"
                  />
                  <span className="text-sm font-medium text-gray-700">Show Trophies</span>
                </label>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Card Width: {cardWidth}px
                </label>
                <input
                  type="range"
                  min="600"
                  max="900"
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
              Preview
            </h3>

            <div className="flex items-center justify-center bg-gray-50 rounded-lg p-12">
              <div className="relative">
                {/* Exact Postfully Style Card */}
                <div
                  ref={cardRef}
                  data-title-card
                  className="bg-white rounded-3xl shadow-lg p-8 flex flex-col justify-between"
                  style={{
                    width: `${cardWidth}px`,
                    height: '300px',
                    backgroundColor: '#FFFFFF'
                  }}
                >
                  {/* Header with profile and trophies */}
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
                      <div className="text-xl font-semibold text-[#111827] truncate">{username}</div>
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

                  {/* Title - Takes up most of the middle space */}
                  <div className="flex-1 flex items-center">
                    <h2 className="text-3xl font-bold text-[#111827] leading-tight line-clamp-4">
                      {postTitle}
                    </h2>
                  </div>

                  {/* Stats - Fixed at bottom with proper spacing */}
                  <div className="flex items-center gap-8 text-gray-600 mt-4 pt-4 border-t border-gray-100">
                    <div className="flex items-center gap-2">
                      <ArrowUp className="w-6 h-6" />
                      <span className="text-lg font-medium">{upvotes}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <MessageCircle className="w-6 h-6" />
                      <span className="text-lg font-medium">{comments}</span>
                    </div>

                    <div className="flex items-center gap-2 ml-auto">
                      <Share className="w-6 h-6" />
                      <span className="text-lg font-medium">Share</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Export Options */}
          <div className="mt-6 space-y-3">
            <button
              onClick={handleSave}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-4 rounded-lg transition-colors"
            >
              Save Title Card Design
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}