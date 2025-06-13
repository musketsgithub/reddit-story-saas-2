import { NextRequest, NextResponse } from 'next/server';
import { getBaseUrl } from '@/lib/utils';

// This function generates a sample title card HTML string.
// It's a simplified version of what the frontend component generates.
function getSampleTitleCardHtml(cardWidth: number) {
  const username = 'Test Account';
  const postTitle = 'This is a test title for a manual job';
  const upvotes = '1.5k';
  const comments = '342';
  const profilePicUrl = `${getBaseUrl()}/reddit_avatar.png`;
  const trophyImageUrl = `${getBaseUrl()}/reddit_trophies.png`;

  return `
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <script src="https://cdn.tailwindcss.com"></script>
        <style>
          .line-clamp-4 {
            overflow: hidden;
            display: -webkit-box;
            -webkit-box-orient: vertical;
            -webkit-line-clamp: 4;
          }
          html, body {
            margin: 0;
            padding: 0;
            height: 100%;
            width: 100%;
            background: transparent;
          }
        </style>
      </head>
      <body>
        <div
          data-title-card
          class="rounded-3xl shadow-lg p-8 flex flex-col justify-between overflow-hidden"
          style="width: ${cardWidth}px; height: 300px; background-color: #FFFFFF; border: 4px solid red; margin: 0 !important; display: block !important;"
        >
          <div class="flex items-center gap-4 mb-4" style="background: rgba(255,0,0,0.1);">
            <div class="w-16 h-16 rounded-full flex items-center justify-center overflow-hidden flex-shrink-0" style="background-color: #FF4500;">
              <img src="${profilePicUrl}" alt="Profile Avatar" class="w-full h-full object-cover"/>
            </div>
            <div class="flex-1 min-w-0">
              <div class="text-xl font-semibold text-gray-900 truncate">${username}</div>
              <div class="flex items-center gap-2 mt-1">
                <img src="${trophyImageUrl}" alt="Reddit Trophies" class="h-6 object-contain"/>
              </div>
            </div>
          </div>
          <div class="flex-1 flex items-center" style="background: rgba(0,255,0,0.1);">
            <div>
              <h1 class="text-4xl font-bold text-gray-900 leading-tight line-clamp-4">${postTitle}</h1>
            </div>
          </div>
          <div class="flex items-center gap-8 text-gray-600 mt-4 pt-4 border-t border-gray-100" style="background: rgba(0,0,255,0.1);">
            <div class="flex items-center gap-2">
              <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 11l5-5m0 0l5 5m-5-5v12"></path></svg>
              <span class="text-lg font-medium">${upvotes}</span>
            </div>
            <div class="flex items-center gap-2">
              <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"></path></svg>
              <span class="text-lg font-medium">${comments}</span>
            </div>
          </div>
        </div>
      </body>
    </html>
  `;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const cardWidth = parseInt(searchParams.get('width') || '800', 10);
    const html = getSampleTitleCardHtml(cardWidth);

    // Call the central rendering API
    const response = await fetch(`${getBaseUrl()}/api/title-card/render`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ html, width: cardWidth, height: 300 }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Failed to render manual card test image:', errorText);
      return NextResponse.json(
        { error: 'Failed to render image from the rendering service.', details: errorText },
        { status: response.status }
      );
    }

    const imageBlob = await response.blob();

    // Return the image directly
    return new NextResponse(imageBlob, {
      headers: {
        'Content-Type': 'image/png',
      },
    });

  } catch (error) {
    console.error('Error in test-manual-card endpoint:', error);
    return NextResponse.json(
      { error: 'An unexpected error occurred.', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
} 