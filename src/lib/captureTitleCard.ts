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
  // Try the API route first, then fallback to React page route
  const apiUrl = `${baseUrl}/api/title-card/page?username=${encodeURIComponent(username)}&postTitle=${encodeURIComponent(postTitle)}&upvotes=${upvotes}&comments=${comments}&cardWidth=${cardWidth}&showProfilePic=${showProfilePic}&profileColor=${encodeURIComponent(profileColor)}&showTrophies=${showTrophies}`;
  const reactUrl = `${baseUrl}/title-card/preview?username=${encodeURIComponent(username)}&postTitle=${encodeURIComponent(postTitle)}&upvotes=${upvotes}&comments=${comments}&cardWidth=${cardWidth}&showProfilePic=${showProfilePic}&profileColor=${encodeURIComponent(profileColor)}&showTrophies=${showTrophies}`;
  
  console.log('Launching browser for title card capture...');
  console.log('Base URL:', baseUrl);
  console.log('API URL:', apiUrl);
  console.log('React URL:', reactUrl);
  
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
  
  // Try API route first
  let url = apiUrl;
  let attempt = 1;
  
  while (attempt <= 2) {
    try {
      console.log(`Attempt ${attempt}: Navigating to ${url}`);
      
      await page.goto(url, { 
        waitUntil: 'networkidle0',
        timeout: 60000
      });
      console.log('Successfully loaded title card page');
      
      // Check if we got an error page
      const pageTitle = await page.title();
      const pageContent = await page.content();
      console.log('Page title:', pageTitle);
      console.log('Page content preview:', pageContent.substring(0, 500));
      
      // Check for error indicators
      if (pageTitle.includes('404') || pageTitle.includes('Error') || pageContent.includes('404') || pageContent.includes('Internal Server Error')) {
        throw new Error(`Error page detected: ${pageTitle}`);
      }
      
      // Wait for the specific element to be present
      console.log('Waiting for title card element...');
      await page.waitForSelector('[data-title-card]', { timeout: 30000 });
      console.log('Title card element found');
      
      // Wait a bit extra for images to load and styles to apply
      await new Promise(resolve => setTimeout(resolve, 3000));
      console.log('Additional wait completed');
      
      // If we get here, everything worked
      break;
      
    } catch (error) {
      console.error(`Attempt ${attempt} failed:`, error);
      
      if (attempt === 1) {
        // Try the React page route as fallback
        url = reactUrl;
        attempt++;
        console.log('Trying React page route as fallback...');
        continue;
      }
      
      // Both attempts failed, do debugging
      console.error('Both attempts failed, taking debug screenshot...');
      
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
        
        // Check for specific elements
        const bodyExists = await page.$('body') !== null;
        const divExists = await page.$$('div').then(divs => divs.length);
        console.log('Body exists:', bodyExists, 'Div count:', divExists);
        
      } catch (debugError) {
        console.error('Debug screenshot failed:', debugError);
      }
      
      await browser.close();
      throw new Error(`Failed to load title card page after ${attempt} attempts: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
  const card = await page.$('[data-title-card]');
  if (!card) {
    await browser.close();
    throw new Error('Could not find title card element');
  }
  // Take screenshot to a buffer first (not directly to file)
  const screenshotBuffer = await card.screenshot({ 
    omitBackground: true
  });
  await browser.close();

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