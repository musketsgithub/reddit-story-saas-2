import puppeteer from 'puppeteer';
import chromium from '@sparticuz/chromium';
import sharp from 'sharp';
import { getBaseUrl } from './utils';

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
                <h2 class="text-3xl font-bold text-gray-900 leading-tight line-clamp-4">
                  ${postTitle}
                </h2>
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
}: TitleCardProps) {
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

  const browser = await puppeteer.launch(browserOptions);
  const page = await browser.newPage();
  
  try {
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
    
  } catch (error) {
    console.error('Failed to set HTML content:', error);
    
    try {
      const debugScreenshot = await page.screenshot({ fullPage: true });
      console.log('Debug screenshot taken, size:', debugScreenshot.length);
      
      const pageContent = await page.content();
      console.log('Final page content length:', pageContent.length);
      console.log('Final page content preview:', pageContent.substring(0, 1000));
      
      const elementCount = await page.$$eval('*', elements => elements.length);
      console.log('Total elements on page:', elementCount);
      
      const titleCardExists = await page.$('[data-title-card]') !== null;
      console.log('Title card element exists:', titleCardExists);
      
    } catch (debugError) {
      console.error('Debug screenshot failed:', debugError);
    }
    
    await browser.close();
    throw new Error(`Failed to generate title card: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }

  // Find the title card element
  const card = await page.$('[data-title-card]');
  if (!card) {
    await browser.close();
    throw new Error('Could not find title card element');
  }

  console.log('Taking screenshot of title card element...');
  
  // Take screenshot to a buffer first (not directly to file)
  const screenshotBuffer = await card.screenshot({ 
    omitBackground: true
  });
  await browser.close();

  console.log('Screenshot captured, processing with rounded corners...');

  // Get image metadata to create proper rounded corner mask
  const image = sharp(screenshotBuffer);
  const { width, height } = await image.metadata();
  
  if (!width || !height) {
    throw new Error('Could not get image dimensions');
  }

  // Create a rounded corner mask SVG with proper dimensions
  const roundedCornerSvg = `
    <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <rect width="${width}" height="${height}" rx="${cornerRadius}" ry="${cornerRadius}" fill="white"/>
    </svg>
  `;

  // Process the image with rounded corners and save to file
  await image
    .composite([{
      input: Buffer.from(roundedCornerSvg),
      blend: 'dest-in'
    }])
    .png()
    .toFile(outputPath);

  console.log('Title card saved successfully to:', outputPath);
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