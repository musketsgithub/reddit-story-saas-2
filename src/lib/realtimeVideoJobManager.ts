/**
 * Real-time Video Job Manager using Supabase Subscriptions
 * No polling needed - updates come instantly via WebSocket!
 */

import { createClient, SupabaseClient, RealtimeChannel } from '@supabase/supabase-js'

interface VideoJob {
  job_id: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  progress: number;
  current_stage: string;
  progress_details: Record<string, any>;
  last_progress_update: string;
  story_title: string;
  story_content: string;
  video_url?: string;
  error_message?: string;
  created_at: string;
  updated_at: string;
  user_id: string;
}

interface JobUpdateCallback {
  (job: VideoJob, updateType: 'created' | 'updated' | 'deleted'): void;
}

export class RealtimeVideoJobManager {
  private supabase: SupabaseClient;
  private jobSubscription: RealtimeChannel | null = null;
  private jobs: Map<string, VideoJob> = new Map();
  private callbacks: Set<JobUpdateCallback> = new Set();
  private isInitialized = false;

  constructor(supabaseUrl?: string, supabaseKey?: string) {
    // Use provided credentials or fall back to environment variables
    this.supabase = createClient(
      supabaseUrl || process.env.NEXT_PUBLIC_SUPABASE_URL!,
      supabaseKey || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
  }

  /**
   * Initialize real-time subscriptions
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      console.log('⚠️ Real-time manager already initialized');
      return;
    }

    console.log('🔌 Setting up real-time subscriptions...');

    try {
      // Clean up any existing subscription first
      if (this.jobSubscription) {
        await this.jobSubscription.unsubscribe();
        this.jobSubscription = null;
      }

      // Subscribe to video job updates
      this.jobSubscription = this.supabase
        .channel(`video_jobs_channel_${Date.now()}`) // Unique channel name
        .on(
          'postgres_changes',
          {
            event: '*', // Listen to INSERT, UPDATE, DELETE
            schema: 'public',
            table: 'videos'
          },
          (payload) => {
            this.handleJobUpdate(payload);
          }
        )
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            console.log('✅ Real-time subscriptions active!');
            this.isInitialized = true;
          } else if (status === 'CHANNEL_ERROR') {
            console.error('❌ Real-time subscription error');
            this.isInitialized = false;
          } else if (status === 'TIMED_OUT') {
            console.error('⏰ Real-time subscription timed out');
            this.isInitialized = false;
          }
        });

      // Load existing jobs for the current user
      await this.loadUserJobs();

    } catch (error) {
      console.error('❌ Failed to initialize real-time subscriptions:', error);
      this.isInitialized = false;
      throw error;
    }
  }

  /**
   * Add a callback for job updates
   */
  onJobUpdate(callback: JobUpdateCallback): () => void {
    this.callbacks.add(callback);
    
    // Return cleanup function
    return () => {
      this.callbacks.delete(callback);
    };
  }

  /**
   * Handle real-time job updates from Supabase
   */
  private handleJobUpdate(payload: any): void {
    const { eventType, new: newRecord, old: oldRecord } = payload;
    
    console.log(`📡 Real-time update: ${eventType}`, newRecord || oldRecord);
    
    switch (eventType) {
      case 'INSERT':
        this.handleJobCreated(newRecord);
        break;
      case 'UPDATE':
        this.handleJobUpdated(newRecord, oldRecord);
        break;
      case 'DELETE':
        this.handleJobDeleted(oldRecord);
        break;
    }
  }

  /**
   * Handle new job created
   */
  private handleJobCreated(job: VideoJob): void {
    console.log(`🆕 New job created: ${job.job_id}`);
    this.jobs.set(job.job_id, job);
    
    // Notify all callbacks
    this.callbacks.forEach(callback => {
      try {
        callback(job, 'created');
      } catch (error) {
        console.error('Error in job update callback:', error);
      }
    });
  }

  /**
   * Handle job progress update
   */
  private handleJobUpdated(newJob: VideoJob, oldJob: VideoJob): void {
    const jobId = newJob.job_id;
    console.log(`📊 Job ${jobId} updated: ${newJob.progress}% - ${newJob.current_stage}`);
    
    // Update local storage
    this.jobs.set(jobId, newJob);
    
    // Notify all callbacks
    this.callbacks.forEach(callback => {
      try {
        callback(newJob, 'updated');
      } catch (error) {
        console.error('Error in job update callback:', error);
      }
    });

    // Handle status changes
    if (newJob.status === 'completed' && oldJob?.status !== 'completed') {
      this.handleJobCompleted(newJob);
    } else if (newJob.status === 'failed' && oldJob?.status !== 'failed') {
      this.handleJobFailed(newJob);
    }
  }

  /**
   * Handle job deleted
   */
  private handleJobDeleted(job: VideoJob): void {
    console.log(`🗑️ Job deleted: ${job.job_id}`);
    this.jobs.delete(job.job_id);
    
    // Notify all callbacks
    this.callbacks.forEach(callback => {
      try {
        callback(job, 'deleted');
      } catch (error) {
        console.error('Error in job update callback:', error);
      }
    });
  }

  /**
   * Submit a new job using the existing video generation API
   */
  async submitJob(videoData: any): Promise<{
    success: boolean;
    jobId?: string;
    error?: string;
  }> {
    try {
      console.log('📝 Submitting video job...');
      
      // Create FormData for the existing API
      const formData = new FormData();
      formData.append('data', new Blob([JSON.stringify(videoData)], { type: 'application/json' }));
      
      // Add upload settings
      if (videoData.uploadSettings?.isAutomated) {
        formData.append('isAutomated', 'true');
      }
      if (videoData.uploadSettings?.jobName) {
        formData.append('jobName', videoData.uploadSettings.jobName);
      }

      // Add title card image if present (legacy support)
      if (videoData.titleCard?.imageData) {
        const response = await fetch(videoData.titleCard.imageData);
        const blob = await response.blob();
        formData.append('titleCardImage', blob, 'title-card.png');
        delete videoData.titleCard.imageData;
      }

      console.log('📤 Sending request to /api/video/generate...');
      const response = await fetch('/api/video/generate', {
        method: 'POST',
        body: formData
      });

      console.log(`📥 Response status: ${response.status} ${response.statusText}`);

      // Check if the response is JSON
      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        const textResponse = await response.text();
        console.error('❌ Non-JSON response:', textResponse);
        throw new Error(`Server returned non-JSON response (${response.status}): ${textResponse.substring(0, 200)}...`);
      }

      let result;
      try {
        result = await response.json();
      } catch (jsonError) {
        const textResponse = await response.text();
        console.error('❌ Failed to parse JSON response:', textResponse);
        throw new Error(`Invalid JSON response from server: ${textResponse.substring(0, 200)}...`);
      }
      
      if (!response.ok) {
        console.error('❌ API error response:', result);
        
        // For insufficient credits, pass through the detailed error
        if (response.status === 402 && result.error?.includes('Insufficient credits')) {
          const details = result.details || {};
          throw new Error(`Insufficient credits - required: ${details.required || 0}, current: ${details.current || 0}, shortfall: ${details.shortfall || 0}`);
        }
        
        throw new Error(result.error || `Server error: ${response.status} ${response.statusText}`);
      }

      console.log(`✅ Job submitted: ${result.jobId}`);

      return {
        success: true,
        jobId: result.jobId
      };

    } catch (error) {
      console.error('❌ Job submission failed:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Load existing jobs for the current user
   */
  async loadUserJobs(limit: number = 20): Promise<void> {
    try {
      console.log('📥 Loading user jobs...');
      
      const { data: jobs, error } = await this.supabase
        .from('videos')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) throw error;

      // Store jobs locally
      jobs?.forEach(job => {
        this.jobs.set(job.job_id, job);
      });

      console.log(`✅ Loaded ${jobs?.length || 0} existing jobs`);
    } catch (error) {
      console.error('❌ Failed to load user jobs:', error);
      throw error;
    }
  }

  /**
   * Get job by ID
   */
  getJob(jobId: string): VideoJob | undefined {
    return this.jobs.get(jobId);
  }

  /**
   * Get all jobs
   */
  getAllJobs(): VideoJob[] {
    return Array.from(this.jobs.values()).sort((a, b) => 
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }

  /**
   * Get jobs by status
   */
  getJobsByStatus(status: VideoJob['status']): VideoJob[] {
    return this.getAllJobs().filter(job => job.status === status);
  }

  /**
   * Handle job completion
   */
  private handleJobCompleted(job: VideoJob): void {
    console.log(`🎉 Job ${job.job_id} completed!`);
    
    // Show browser notification if permission granted
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('Video Generation Complete!', {
        body: `"${job.story_title}" has finished processing`,
        icon: '/favicon.ico'
      });
    }
  }

  /**
   * Handle job failure
   */
  private handleJobFailed(job: VideoJob): void {
    console.log(`❌ Job ${job.job_id} failed: ${job.error_message}`);
    
    // Show browser notification if permission granted
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('Video Generation Failed', {
        body: `"${job.story_title}" failed: ${job.error_message}`,
        icon: '/favicon.ico'
      });
    }
  }

  /**
   * Request notification permission
   */
  async requestNotificationPermission(): Promise<boolean> {
    if ('Notification' in window) {
      const permission = await Notification.requestPermission();
      return permission === 'granted';
    }
    return false;
  }

  /**
   * Clean up subscriptions
   */
  cleanup(): void {
    if (this.jobSubscription) {
      this.supabase.removeChannel(this.jobSubscription);
      this.jobSubscription = null;
      console.log('🧹 Cleaned up real-time subscriptions');
    }
    this.callbacks.clear();
    this.jobs.clear();
    this.isInitialized = false;
  }

  /**
   * Check if manager is initialized
   */
  get initialized(): boolean {
    return this.isInitialized;
  }
}

// Export a singleton instance
export const realtimeVideoJobManager = new RealtimeVideoJobManager(); 