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
  const url = `${baseUrl}/title-card/preview?username=${encodeURIComponent(username)}&postTitle=${encodeURIComponent(postTitle)}&upvotes=${upvotes}&comments=${comments}&cardWidth=${cardWidth}&showProfilePic=${showProfilePic}&profileColor=${encodeURIComponent(profileColor)}&showTrophies=${showTrophies}`;
  
  console.log('Launching browser for title card capture...');
  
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
    console.log('Navigating to title card URL:', url);
    await page.goto(url, { 
      waitUntil: 'domcontentloaded', // Less strict than networkidle0
      timeout: 60000 // Increase timeout to 60 seconds
    });
    console.log('Successfully loaded title card page');
    
    // Wait a bit extra for images to load
    await new Promise(resolve => setTimeout(resolve, 2000));
  } catch (error) {
    await browser.close();
    console.error('Failed to load title card page:', error);
    throw new Error(`Failed to load title card page: ${error instanceof Error ? error.message : 'Unknown error'}`);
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