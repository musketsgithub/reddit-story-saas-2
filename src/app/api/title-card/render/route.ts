import { NextRequest, NextResponse } from 'next/server'
import { getBaseUrl } from '@/lib/utils'
import { captureTitleCard } from '@/lib/captureTitleCard'
import { writeFile, readFile, unlink } from 'fs/promises'
import path from 'path'
import os from 'os'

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

    // Create a temporary file path
    const tempDir = os.tmpdir()
    const outputPath = path.join(tempDir, `title-card-${Date.now()}.png`)

    try {
      // Generate the title card image and get the buffer directly
      const imageBuffer = await captureTitleCard({
        username,
        postTitle,
        upvotes,
        comments,
        cardWidth,
        showProfilePic,
        profileColor,
        showTrophies,
        outputPath
      })

      // Return the image buffer
      return new NextResponse(imageBuffer, {
        headers: {
          'Content-Type': 'image/png',
          'Cache-Control': 'public, max-age=31536000'
        }
      })
    } finally {
      // Clean up the temporary file
      try {
        await unlink(outputPath)
      } catch (error) {
        console.error('Error cleaning up temporary file:', error)
      }
    }
  } catch (error) {
    console.error('Error in title-card/render:', error)
    return NextResponse.json({ error: 'Failed to render title card' }, { status: 500 })
  }
} 