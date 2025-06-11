import { NextRequest, NextResponse } from 'next/server'
import { captureTitleCard } from '@/lib/captureTitleCard'
import { promises as fs } from 'fs'
import path from 'path'

export async function GET(request: NextRequest) {
  try {
    console.log('Testing title card generation...')
    
    // Test with simple data
    const tempPath = path.join('/tmp', `test-title-card-${Date.now()}.png`)
    
    await captureTitleCard({
      username: 'TestUser',
      postTitle: 'This is a test title card',
      upvotes: '123',
      comments: '45',
      cardWidth: 800,
      showProfilePic: true,
      profileColor: '#FF4500',
      showTrophies: true,
      outputPath: tempPath
    })
    
    // Read the generated image
    const imageBuffer = await fs.readFile(tempPath)
    
    // Clean up
    await fs.unlink(tempPath)
    
    console.log('Title card generation successful!')
    
    return new NextResponse(imageBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Content-Disposition': 'attachment; filename="test-title-card.png"'
      }
    })
    
  } catch (error) {
    console.error('Title card generation test failed:', error)
    return NextResponse.json({ 
      error: 'Title card generation failed',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  }
} 