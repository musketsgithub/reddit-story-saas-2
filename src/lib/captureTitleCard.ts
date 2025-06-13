import puppeteer from 'puppeteer';
import chromium from '@sparticuz/chromium';
import sharp from 'sharp';
import { getBaseUrl } from './utils';
import { writeFile } from 'fs/promises';

export interface TitleCardProps {
  username: string;
  postTitle: string;
  upvotes: string;
  comments: string;
  cardWidth: number;
  showProfilePic: boolean;
  profileColor: string;
  showTrophies: boolean;
  outputPath: string;
  baseUrl?: string; // Optional, defaults to getBaseUrl()
  cornerRadius?: number; // Optional, defaults to 12px to match typical card radius
}

// Generate the exact HTML that matches the React component
function generateTitleCardHTML(props: Omit<TitleCardProps, 'outputPath' | 'baseUrl' | 'cornerRadius'>) {
  const { username, postTitle, upvotes, comments, cardWidth, showProfilePic, profileColor, showTrophies } = props;
  
  // Use the base URL to access public files properly
  const baseUrl = getBaseUrl();
  const profilePicUrl = `${baseUrl}/reddit_avatar.png`;
  const trophyImageUrl = `${baseUrl}/reddit_trophies.png`;
  
  return `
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
          
          /* This ensures the body is only as big as the card itself */
          body {
            margin: 0;
            padding: 0;
            display: inline-block;
          }
          
          /* Make sure images load properly */
          img {
            max-width: 100%;
            height: auto;
          }
        </style>
      </head>
      <body>
        <div
          data-title-card
          class="rounded-3xl shadow-lg p-8 flex flex-col justify-between overflow-hidden"
          style="width: ${cardWidth}px; height: 300px; background-color: #FFFFFF;"
        >
          <div class="flex items-center gap-4 mb-4">
            ${showProfilePic ? `
              <div
                class="w-16 h-16 rounded-full flex items-center justify-center overflow-hidden flex-shrink-0"
                style="background-color: ${profileColor};"
              >
                <img 
                  src="${profilePicUrl}" 
                  alt="Profile Avatar"
                  class="w-full h-full object-cover"
                />
              </div>
            ` : ''}
            <div class="flex-1 min-w-0">
              <div class="text-xl font-semibold text-gray-900 truncate">${username}</div>
              ${showTrophies ? `
                <div class="flex items-center gap-2 mt-1">
                  <img 
                    src="${trophyImageUrl}" 
                    alt="Reddit Trophies" 
                    class="h-6 object-contain"
                  />
                </div>
              ` : ''}
            </div>
          </div>
          
          <div class="flex-1 flex items-center">
            <div>
              <h1 class="text-4xl font-bold text-gray-900 leading-tight line-clamp-4">
                ${postTitle}
              </h1>
            </div>
          </div>
          
          <div class="flex items-center gap-8 text-gray-600 mt-4 pt-4 border-t border-gray-100">
            <div class="flex items-center gap-2">
              <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 11l5-5m0 0l5 5m-5-5v12"></path>
              </svg>
              <span class="text-lg font-medium">${upvotes}</span>
            </div>

            <div class="flex items-center gap-2">
              <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"></path>
              </svg>
              <span class="text-lg font-medium">${comments}</span>
            </div>

            <div class="flex items-center gap-2 ml-auto">
              <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"></path>
              </svg>
              <span class="text-lg font-medium">Share</span>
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
  `;
}

export async function captureTitleCard({
  username,
  postTitle,
  upvotes,
  comments,
  cardWidth,
  showProfilePic,
  profileColor,
  showTrophies,
  outputPath,
  baseUrl = getBaseUrl(),
  cornerRadius = 22,
}: TitleCardProps): Promise<Buffer> {
  console.log('Generating title card with direct HTML approach...');
  
  // Generate HTML directly instead of making HTTP calls
  const html = generateTitleCardHTML({
    username,
    postTitle,
    upvotes,
    comments,
    cardWidth,
    showProfilePic,
    profileColor,
    showTrophies
  });
  
  console.log('HTML generated, launching browser...');
  
  let browser;
  try {
    // Configure Puppeteer for Vercel with @sparticuz/chromium
    const browserOptions: any = {
      headless: chromium.headless,
      args: [
        ...chromium.args,
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--no-first-run',
        '--no-zygote',
        '--single-process',
        '--disable-gpu'
      ]
    };

    // Use chromium executable in production (Vercel)
    if (process.env.VERCEL || process.env.NODE_ENV === 'production') {
      browserOptions.executablePath = await chromium.executablePath();
    }

    browser = await puppeteer.launch(browserOptions);
    const page = await browser.newPage();
    
    console.log('Setting HTML content directly...');
    
    // Set the HTML content directly instead of navigating to a URL
    await page.setContent(html, { 
      waitUntil: 'networkidle0',
      timeout: 60000
    });
    console.log('HTML content set successfully');
    
    // Wait for the specific element to be present
    console.log('Waiting for title card element...');
    await page.waitForSelector('[data-title-card]', { timeout: 30000 });
    console.log('Title card element found');
    
    // Wait a bit extra for images to load and styles to apply
    await new Promise(resolve => setTimeout(resolve, 3000));
    console.log('Additional wait completed');

    // Take a screenshot of the title card element
    const element = await page.$('[data-title-card]');
    if (!element) {
      throw new Error('Title card element not found after waiting');
    }

    const screenshot = await element.screenshot({
      type: 'png'
    });

    // Convert screenshot to Buffer and write to file
    const buffer = Buffer.from(screenshot);

    // Use sharp to apply rounded corners (transparent corners)
    const roundedBuffer = await sharp(buffer)
      .composite([
        {
          input: Buffer.from(
            `<svg><rect x="0" y="0" width="${cardWidth}" height="300" rx="${cornerRadius}" ry="${cornerRadius}"/></svg>`
          ),
          blend: 'dest-in'
        }
      ])
      .png()
      .toBuffer();

    await writeFile(outputPath, roundedBuffer);
    // Return the buffer with transparent corners
    return roundedBuffer;
  } catch (error) {
    console.error('Error in captureTitleCard:', error);
    throw error;
  } finally {
    if (browser) {
      await browser.close();
    }
  }
}

// Example usage (uncomment to test directly):
// captureTitleCard({
//   username: 'reddit_user',
//   postTitle: 'FedEx Throws My New Guitar',
//   upvotes: '249',
//   comments: '57',
//   cardWidth: 800,
//   showProfilePic: true,
//   profileColor: '#FF4500',
//   showTrophies: true,
//   outputPath: 'title-card.png',
// }); 