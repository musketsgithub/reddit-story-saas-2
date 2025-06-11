import { NextRequest, NextResponse } from 'next/server'
import { getBaseUrl } from '@/lib/utils'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const {
      username,
      postTitle,
      upvotes,
      comments,
      cardWidth = 800,
      showProfilePic = true,
      profileColor = '#FF4500',
      showTrophies = true
    } = body

    // Create the exact same HTML structure as the React component
    const cardHtml = `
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
                  />
                </div>
              ` : ''}
              <div class="flex-1 min-w-0">
                <div class="text-xl font-semibold text-[#111827] truncate">${username}</div>
                ${showTrophies ? `
                  <div class="flex items-center gap-2 mt-1">
                    <img 
                      src="/reddit_trophies.png" 
                      alt="Reddit Trophies" 
                      class="h-6 object-contain"
                    />
                  </div>
                ` : ''}
              </div>
            </div>
            
            <div class="flex-1 flex items-center">
              <h2 class="text-3xl font-bold text-[#111827] leading-tight line-clamp-4">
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
    `

    // Include Tailwind CSS and the same styles as manual jobs
    const fullHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <script src="https://cdn.tailwindcss.com"></script>
          <style>
            /* Critical styles that need to be defined */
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
              display: flex;
              justify-content: center;
              align-items: center;
              min-height: 100vh;
              background: white;
            }
          </style>
        </head>
        <body>
          ${cardHtml}
        </body>
      </html>
    `

    // Call the render-html endpoint (same as manual jobs)
    const response = await fetch(`${getBaseUrl()}/api/render-html`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        html: fullHtml,
        width: cardWidth,
        height: 300,
        wait_time: 500
      })
    })

    if (!response.ok) {
      console.error('Failed to render HTML to image:', response.status, response.statusText)
      return NextResponse.json({ error: 'Failed to render title card' }, { status: 500 })
    }

    // Return the image blob directly
    const imageBlob = await response.blob()
    return new NextResponse(imageBlob, {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
      },
    })

  } catch (error) {
    console.error('Error in title card render endpoint:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
} 