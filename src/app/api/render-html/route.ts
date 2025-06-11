import { NextRequest, NextResponse } from 'next/server';
import puppeteer from 'puppeteer';
import chromium from '@sparticuz/chromium';
import { v4 as uuid } from 'uuid';
import { promises as fs } from 'fs';
import path from 'path';

interface HTMLContent {
  html?: string;
  url?: string;
  width: number;
  height: number;
  wait_time?: number;
}

export async function POST(request: NextRequest) {
  try {
    console.log('Received render-html request');
    
    // Parse request body
    const content: HTMLContent = await request.json();
    console.log('Request content:', {
      width: content.width,
      height: content.height,
      wait_time: content.wait_time,
      html_length: content.html?.length
    });

    // Validate required fields
    if (!content.html || !content.width || !content.height) {
      console.error('Missing required fields:', { 
        hasHtml: !!content.html, 
        width: content.width, 
        height: content.height 
      });
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Create temp directory if it doesn't exist
    const temp_dir = path.join(process.cwd(), 'temp');
    await fs.mkdir(temp_dir, { recursive: true });
    console.log('Created temp directory:', temp_dir);
    
    // Generate unique filename
    const image_path = path.join(temp_dir, `${uuid()}.png`);
    console.log('Generated image path:', image_path);
    
    let browser;
    let fileDeleted = false;
    try {
      console.log('Launching browser...');
      // Launch browser
      // Configure Puppeteer for Vercel with @sparticuz/chromium
      const browserOptions: any = {
        headless: chromium.headless, // Use chromium.headless instead of true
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
      console.log('Browser launched');
      
      const page = await browser.newPage();
      console.log('New page created');
      
      // Set viewport
      await page.setViewport({
        width: content.width,
        height: content.height
      });
      console.log('Viewport set:', { width: content.width, height: content.height });
      
      // Extract styles using a more compatible regex approach
      const styleMatch = content.html.match(/<style>([\s\S]*?)<\/style>/);
      const existingStyles = styleMatch ? styleMatch[1] : '';
      const htmlWithoutStyles = content.html.replace(/<style>[\s\S]*?<\/style>/, '');
      
      // Modify the HTML to ensure transparency
      const modifiedHtml = `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <style>
              ${existingStyles}
              /* Additional styles to ensure proper rendering */
              body {
                margin: 0;
                padding: 0;
                display: flex;
                justify-content: center;
                align-items: center;
                min-height: 100vh;
                background: transparent !important;
              }
              /* Only make the container background transparent */
              .min-w-fit {
                background: transparent !important;
              }
              /* Keep the actual card background white */
              [data-title-card] {
                background-color: #FFFFFF !important;
              }
            </style>
          </head>
          <body>
            ${htmlWithoutStyles}
          </body>
        </html>
      `;
      
      // Set content and wait for network idle
      await page.setContent(modifiedHtml, { waitUntil: 'networkidle0' });
      console.log('Content set');
      
      // Wait additional time if specified
      if (content.wait_time && content.wait_time > 0) {
        await new Promise(resolve => setTimeout(resolve, content.wait_time));
        console.log('Waited additional time:', content.wait_time);
      }
      
      // Take screenshot with transparency enabled
      await page.screenshot({
        path: image_path as `${string}.png`,
        fullPage: true,
        omitBackground: true // Enable transparency
      });
      console.log('Screenshot taken with transparency');
      
      // Close browser
      await browser.close();
      console.log('Browser closed');
      
      // Read the image file
      const imageBuffer = await fs.readFile(image_path);
      console.log('Image file read, size:', imageBuffer.length);
      
      // Delete the temporary file
      await fs.unlink(image_path);
      fileDeleted = true;
      console.log('Temporary file deleted');
      
      // Return the image with proper headers
      return new NextResponse(imageBuffer, {
        headers: {
          'Content-Type': 'image/png',
          'Content-Disposition': 'attachment; filename="rendered.png"'
        }
      });
      
    } catch (error) {
      console.error('HTML rendering failed:', error);
      // Ensure browser is closed on error
      if (browser) {
        try {
          await browser.close();
          console.log('Browser closed after error');
        } catch (e) {
          console.error('Failed to close browser:', e);
        }
      }
      throw error;
    } finally {
      // Cleanup: Delete the temporary file if it hasn't been deleted already
      if (!fileDeleted) {
        try {
          await fs.unlink(image_path);
          console.log('Cleanup: temporary file deleted');
        } catch (e) {
          // Only log if it's not a "file not found" error
          if (e && typeof e === 'object' && 'code' in e && e.code !== 'ENOENT') {
            console.error('Failed to cleanup temporary file:', e);
          }
        }
      }
    }
    
  } catch (error) {
    console.error('Error in render-html endpoint:', error);
    return NextResponse.json(
      { error: 'Server error', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
} 