import { NextRequest, NextResponse } from 'next/server';
import puppeteer from 'puppeteer';
import chromium from '@sparticuz/chromium';

export async function POST(request: NextRequest) {
  try {
    const { html } = await request.json();
    
    if (!html) {
      return NextResponse.json({ error: 'HTML content is required' }, { status: 400 });
    }

    console.log('Rendering HTML with Puppeteer...');
    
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
      
      // Set the HTML content directly
      await page.setContent(html, { 
        waitUntil: 'networkidle0',
        timeout: 60000
      });
      console.log('HTML content set successfully');
      
      // Wait a bit for styles and images to load
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Take screenshot
      const screenshot = await page.screenshot({ 
        fullPage: true,
        type: 'png'
      });
      
      await browser.close();
      
      console.log('Screenshot captured successfully, size:', screenshot.length);
      
      return new NextResponse(screenshot, {
        headers: {
          'Content-Type': 'image/png',
          'Content-Disposition': 'attachment; filename="rendered-html.png"'
        }
      });
      
    } catch (error) {
      console.error('Failed to render HTML:', error);
      await browser.close();
      throw error;
    }
    
  } catch (error) {
    console.error('Error in render-html:', error);
    return NextResponse.json(
      { error: 'Failed to render HTML', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
} 