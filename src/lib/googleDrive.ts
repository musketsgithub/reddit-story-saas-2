import { google } from 'googleapis'
import { createServerClient } from './supabase'

export interface GoogleDriveAuth {
  access_token: string
  refresh_token: string
}

export interface UploadResult {
  fileId: string
  fileName: string
  folderId: string
  webViewLink: string
  webContentLink: string
}

// Setup Google OAuth2 client
export function setupGoogleAuth(tokens: GoogleDriveAuth) {
  const auth = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  )
  
  auth.setCredentials({
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token
  })
  
  return auth
}

// Ensure the main reddit_stories folder exists
export async function ensureRedditStoriesFolder(auth: any, userId: string): Promise<string> {
  const drive = google.drive({ version: 'v3', auth })
  const supabase = createServerClient()
  
  // Check if we already have the folder ID stored
  const { data: userProfile } = await supabase
    .from('user_profiles')
    .select('reddit_stories_folder_id')
    .eq('user_id', userId)
    .single()
  
  if (userProfile?.reddit_stories_folder_id) {
    // Verify folder still exists
    try {
      await drive.files.get({ fileId: userProfile.reddit_stories_folder_id })
      return userProfile.reddit_stories_folder_id
    } catch (error) {
      console.log('Stored folder no longer exists, creating new one')
    }
  }
  
  // Check if reddit_stories folder exists
  const folders = await drive.files.list({
    q: "name='reddit_stories' and mimeType='application/vnd.google-apps.folder' and trashed=false",
    fields: 'files(id, name)'
  })
  
  let folderId: string
  
  if (folders.data.files && folders.data.files.length > 0) {
    folderId = folders.data.files[0].id!
  } else {
    // Create reddit_stories folder
    const folder = await drive.files.create({
      requestBody: {
        name: 'reddit_stories',
        mimeType: 'application/vnd.google-apps.folder'
      }
    })
    folderId = folder.data.id!
  }
  
  // Store folder ID in database (upsert user profile)
  await supabase
    .from('user_profiles')
    .upsert({ 
      user_id: userId,
      reddit_stories_folder_id: folderId 
    })
    .eq('user_id', userId)
  
  return folderId
}

// Ensure a job-specific folder exists for automated jobs
export async function ensureJobFolder(auth: any, jobName: string, parentFolderId: string, jobId: string): Promise<string> {
  const drive = google.drive({ version: 'v3', auth })
  const supabase = createServerClient()
  
  // Check if we already have the folder ID stored for this job
  const { data: job } = await supabase
    .from('automated_jobs')
    .select('google_drive_folder_id')
    .eq('id', jobId)
    .single()
  
  if (job?.google_drive_folder_id) {
    // Verify folder still exists
    try {
      await drive.files.get({ fileId: job.google_drive_folder_id })
      return job.google_drive_folder_id
    } catch (error) {
      console.log('Stored job folder no longer exists, creating new one')
    }
  }
  
  // Check if job folder exists
  const folders = await drive.files.list({
    q: `name='${jobName}' and mimeType='application/vnd.google-apps.folder' and parents in '${parentFolderId}' and trashed=false`,
    fields: 'files(id, name)'
  })
  
  let folderId: string
  
  if (folders.data.files && folders.data.files.length > 0) {
    folderId = folders.data.files[0].id!
  } else {
    // Create job folder
    const folder = await drive.files.create({
      requestBody: {
        name: jobName,
        mimeType: 'application/vnd.google-apps.folder',
        parents: [parentFolderId]
      }
    })
    folderId = folder.data.id!
  }
  
  // Store folder ID in automated_jobs table
  await supabase
    .from('automated_jobs')
    .update({ google_drive_folder_id: folderId })
    .eq('id', jobId)
  
  return folderId
}

// Ensure the manual_jobs folder exists
export async function ensureManualJobsFolder(auth: any, parentFolderId: string, userId: string): Promise<string> {
  const drive = google.drive({ version: 'v3', auth })
  const supabase = createServerClient()
  
  // Check if we already have the folder ID stored
  const { data: userProfile } = await supabase
    .from('user_profiles')
    .select('manual_jobs_folder_id')
    .eq('user_id', userId)
    .single()
  
  if (userProfile?.manual_jobs_folder_id) {
    // Verify folder still exists
    try {
      await drive.files.get({ fileId: userProfile.manual_jobs_folder_id })
      return userProfile.manual_jobs_folder_id
    } catch (error) {
      console.log('Stored manual jobs folder no longer exists, creating new one')
    }
  }
  
  // Check if manual_jobs folder exists
  const folders = await drive.files.list({
    q: `name='manual_jobs' and mimeType='application/vnd.google-apps.folder' and parents in '${parentFolderId}' and trashed=false`,
    fields: 'files(id, name)'
  })
  
  let folderId: string
  
  if (folders.data.files && folders.data.files.length > 0) {
    folderId = folders.data.files[0].id!
  } else {
    // Create manual_jobs folder
    const folder = await drive.files.create({
      requestBody: {
        name: 'manual_jobs',
        mimeType: 'application/vnd.google-apps.folder',
        parents: [parentFolderId]
      }
    })
    folderId = folder.data.id!
  }
  
  // Store folder ID in user profile (upsert)
  await supabase
    .from('user_profiles')
    .upsert({ 
      user_id: userId,
      manual_jobs_folder_id: folderId 
    })
    .eq('user_id', userId)
  
  return folderId
}

// Generate appropriate file name based on job type
export function generateFileName(isAutomated: boolean, jobId: string, jobName?: string): string {
  const now = new Date()
  const dateStr = now.toISOString().split('T')[0] // YYYY-MM-DD format
  
  if (isAutomated) {
    // Format: 2024-01-15_job_abc123.mp4
    return `${dateStr}_${jobId}.mp4`
  } else {
    // Format: 2024-01-15_job_abc123.mp4
    return `${dateStr}_${jobId}.mp4`
  }
}

// Generic file upload function
export async function uploadFileToGoogleDrive(
  tokens: GoogleDriveAuth,
  fileBuffer: Buffer,
  fileName: string,
  mimeType: string,
  folderName: string,
): Promise<{ fileId: string; webViewLink: string }> {
  const auth = setupGoogleAuth(tokens);
  const drive = google.drive({ version: 'v3', auth });

  // 1. Find or create the target folder
  let folderId: string;
  const folderSearch = await drive.files.list({
    q: `name='${folderName}' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
    fields: 'files(id)',
    spaces: 'drive',
  });

  if (folderSearch.data.files && folderSearch.data.files.length > 0) {
    folderId = folderSearch.data.files[0].id!;
  } else {
    const folder = await drive.files.create({
      requestBody: {
        name: folderName,
        mimeType: 'application/vnd.google-apps.folder',
      },
      fields: 'id',
    });
    folderId = folder.data.id!;
  }

  // 2. Upload the file
  const { Readable } = require('stream');
  const response = await drive.files.create({
    requestBody: {
      name: fileName,
      parents: [folderId],
    },
    media: {
      mimeType: mimeType,
      body: Readable.from(fileBuffer),
    },
    fields: 'id, webViewLink',
  });

  if (!response.data.id) {
    throw new Error('Failed to upload file to Google Drive');
  }

  // 3. Make the file public
  await drive.permissions.create({
    fileId: response.data.id,
    requestBody: {
      role: 'reader',
      type: 'anyone',
    },
  });

  return {
    fileId: response.data.id,
    webViewLink: response.data.webViewLink!,
  };
}

// Upload video file to appropriate Google Drive folder
export async function uploadVideoToGoogleDrive(
  videoBuffer: Buffer,
  fileName: string,
  targetFolderId: string,
  auth: any
): Promise<UploadResult> {
  const drive = google.drive({ version: 'v3', auth })
  
  // Upload video to Drive
  const { Readable } = require('stream')
  
  const response = await drive.files.create({
    requestBody: {
      name: fileName,
      parents: [targetFolderId]
    },
    media: {
      mimeType: 'video/mp4',
      body: Readable.from(videoBuffer)
    }
  })
  
  if (!response.data.id) {
    throw new Error('Failed to upload video to Google Drive')
  }
  
  // Make file shareable (anyone with link can view)
  await drive.permissions.create({
    fileId: response.data.id,
    requestBody: {
      role: 'reader',
      type: 'anyone'
    }
  })
  
  // Get shareable links
  const file = await drive.files.get({
    fileId: response.data.id,
    fields: 'webViewLink, webContentLink'
  })
  
  return {
    fileId: response.data.id,
    fileName: fileName,
    folderId: targetFolderId,
    webViewLink: file.data.webViewLink || '',
    webContentLink: file.data.webContentLink || ''
  }
}

// Main function to upload video with proper folder structure
export async function uploadVideoWithFolderStructure(
  videoBuffer: Buffer,
  userId: string,
  jobId: string,
  isAutomated: boolean,
  jobName?: string,
  googleDriveTokens?: GoogleDriveAuth
): Promise<UploadResult> {
  const supabase = createServerClient()
  
  if (!googleDriveTokens) {
    throw new Error('Google Drive tokens are required')
  }
  
  // Setup authentication
  const auth = setupGoogleAuth(googleDriveTokens)
  
  // Log operation start
  const { data: operation } = await supabase
    .from('google_drive_operations')
    .insert({
      user_id: userId,
      operation_type: 'upload',
      operation_status: 'pending'
    })
    .select()
    .single()
  
  try {
    // 1. Ensure reddit_stories folder exists
    const mainFolderId = await ensureRedditStoriesFolder(auth, userId)
    
    let targetFolderId: string
    let fileName: string
    
    if (isAutomated && jobName) {
      // 2a. Create/get job-specific folder for automated jobs
      targetFolderId = await ensureJobFolder(auth, jobName, mainFolderId, jobId)
      fileName = generateFileName(true, jobId, jobName)
    } else {
      // 2b. Create/get manual_jobs folder
      targetFolderId = await ensureManualJobsFolder(auth, mainFolderId, userId)
      fileName = generateFileName(false, jobId)
    }
    
    // 3. Upload video to appropriate folder
    const uploadResult = await uploadVideoToGoogleDrive(
      videoBuffer,
      fileName,
      targetFolderId,
      auth
    )
    
    // Log successful operation
    if (operation) {
      await supabase
        .from('google_drive_operations')
        .update({
          operation_status: 'success',
          file_id: uploadResult.fileId,
          folder_id: uploadResult.folderId,
          file_name: uploadResult.fileName,
          completed_at: new Date().toISOString()
        })
        .eq('id', operation.id)
    }
    
    return uploadResult
    
  } catch (error) {
    // Log failed operation
    if (operation) {
      await supabase
        .from('google_drive_operations')
        .update({
          operation_status: 'failed',
          error_message: error instanceof Error ? error.message : 'Unknown error',
          completed_at: new Date().toISOString()
        })
        .eq('id', operation.id)
    }
    
    throw error
  }
}

// Get user's Google Drive connection status
export async function getUserGoogleDriveStatus(userId: string) {
  const supabase = createServerClient()
  
  const { data: userProfile, error } = await supabase
    .from('user_profiles')
    .select('google_drive_connected, reddit_stories_folder_id, manual_jobs_folder_id')
    .eq('user_id', userId)
    .single()
  
  if (error) {
    throw new Error('Failed to get user Google Drive status')
  }
  
  return {
    connected: userProfile?.google_drive_connected || false,
    mainFolderId: userProfile?.reddit_stories_folder_id,
    manualJobsFolderId: userProfile?.manual_jobs_folder_id
  }
}

// Delete video file from Google Drive
export async function deleteVideoFromGoogleDrive(
  fileId: string,
  userId: string,
  googleDriveTokens: GoogleDriveAuth
): Promise<boolean> {
  const supabase = createServerClient()
  
  // Setup authentication
  const auth = setupGoogleAuth(googleDriveTokens)
  
  // Log operation start
  const { data: operation } = await supabase
    .from('google_drive_operations')
    .insert({
      user_id: userId,
      operation_type: 'delete',
      operation_status: 'pending',
      file_id: fileId
    })
    .select()
    .single()
  
  try {
    const drive = google.drive({ version: 'v3', auth })
    
    // Delete the file from Google Drive
    await drive.files.delete({
      fileId: fileId
    })
    
    // Log successful operation
    if (operation) {
      await supabase
        .from('google_drive_operations')
        .update({
          operation_status: 'success',
          completed_at: new Date().toISOString()
        })
        .eq('id', operation.id)
    }
    
    console.log(`Successfully deleted file ${fileId} from Google Drive`)
    return true
    
  } catch (error) {
    console.error('Error deleting file from Google Drive:', error)
    
    // Log failed operation
    if (operation) {
      await supabase
        .from('google_drive_operations')
        .update({
          operation_status: 'failed',
          error_message: error instanceof Error ? error.message : 'Unknown error',
          completed_at: new Date().toISOString()
        })
        .eq('id', operation.id)
    }
    
    // Don't throw error - just return false so database deletion can still proceed
    return false
  }
} 