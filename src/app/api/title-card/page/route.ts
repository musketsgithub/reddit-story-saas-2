import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url)
    const username = url.searchParams.get('username') || 'reddit_user'
    const postTitle = url.searchParams.get('postTitle') || 'Reddit Post Title'
    const upvotes = url.searchParams.get('upvotes') || '0'
    const comments = url.searchParams.get('comments') || '0'
    const cardWidth = parseInt(url.searchParams.get('cardWidth') || '800')
    const showProfilePic = url.searchParams.get('showProfilePic') === 'true'
    const profileColor = url.searchParams.get('profileColor') || '#FF4500'
    const showTrophies = url.searchParams.get('showTrophies') === 'true'

    // Create a full HTML page that renders just the title card component
    // This uses the exact same CSS and styling as the actual app
    const html = `
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <script src="https://cdn.tailwindcss.com"></script>
          <style>
            /* Line clamp utility that Tailwind needs */
            .line-clamp-4 {
              overflow: hidden;
              display: -webkit-box;
              -webkit-box-orient: vertical;
              -webkit-line-clamp: 4;
            }
            
            /* Ensure proper rendering */
            body {
              margin: 0;
              padding: 0;
              background: #f9fafb;
              display: flex;
              justify-content: center;
              align-items: center;
              min-height: 100vh;
              font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif;
            }
            
            /* Make sure images load properly */
            img {
              max-width: 100%;
              height: auto;
            }
          </style>
        </head>
        <body>
          <div class="flex items-center justify-center bg-gray-50 rounded-lg p-12">
            <div class="relative">
              <div
                data-title-card
                class="bg-white rounded-3xl shadow-lg p-8 flex flex-col justify-between"
                style="width: ${cardWidth}px; height: 300px; background-color: rgb(255, 255, 255);"
              >
                <div class="flex items-center gap-4 mb-4">
                  ${showProfilePic ? `
                    <div
                      class="w-16 h-16 rounded-full flex items-center justify-center overflow-hidden flex-shrink-0"
                      style="background-color: ${profileColor};"
                    >
                      <img 
                        src="/reddit_avatar.png" 
                        alt="Profile Avatar"
                        class="w-full h-full object-cover"
                        crossorigin="anonymous"
                      />
                    </div>
                  ` : ''}
                  <div class="flex-1 min-w-0">
                    <div class="text-xl font-semibold text-gray-900 truncate">${username}</div>
                    ${showTrophies ? `
                      <div class="flex items-center gap-2 mt-1">
                        <img 
                          src="/reddit_trophies.png" 
                          alt="Reddit Trophies" 
                          class="h-6 object-contain"
                          crossorigin="anonymous"
                        />
                      </div>
                    ` : ''}
                  </div>
                </div>
                
                <div class="flex-1 flex items-center">
                  <h2 class="text-3xl font-bold text-gray-900 leading-tight line-clamp-4">
                    ${postTitle}
                  </h2>
                </div>
                
                <div class="flex items-center gap-8 text-gray-600 mt-4 pt-4 border-t border-gray-100">
                  <div class="flex items-center gap-2">
                    <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 11l5-5m0 0l5 5m-5-5v12"></path>
                    </svg>
                    <span class="text-lg font-medium">${upvotes}</span>
                  </div>

                  <div class="flex items-center gap-2">
                    <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"></path>
                    </svg>
                    <span class="text-lg font-medium">${comments}</span>
                  </div>

                  <div class="flex items-center gap-2 ml-auto">
                    <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"></path>
                    </svg>
                    <span class="text-lg font-medium">Share</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <script>
            // Ensure images are loaded before screenshot
            window.addEventListener('load', () => {
              const images = document.querySelectorAll('img');
              let loadedCount = 0;
              const totalImages = images.length;
              
              if (totalImages === 0) {
                document.body.classList.add('ready');
                return;
              }
              
              images.forEach(img => {
                if (img.complete) {
                  loadedCount++;
                } else {
                  img.addEventListener('load', () => {
                    loadedCount++;
                    if (loadedCount === totalImages) {
                      document.body.classList.add('ready');
                    }
                  });
                  img.addEventListener('error', () => {
                    loadedCount++;
                    if (loadedCount === totalImages) {
                      document.body.classList.add('ready');
                    }
                  });
                }
              });
              
              if (loadedCount === totalImages) {
                document.body.classList.add('ready');
              }
            });
          </script>
        </body>
      </html>
    `

    return new NextResponse(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html',
      },
    })

  } catch (error) {
    console.error('Error generating title card page:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
} 