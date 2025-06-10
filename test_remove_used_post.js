// Quick test to see if removeUsedPost is working
// Run this in browser console on your site

async function testRemoveUsedPost(videoJobId) {
  try {
    console.log('Testing removeUsedPost with jobId:', videoJobId);
    
    const response = await fetch('/api/test-remove-used-post', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ videoJobId })
    });
    
    const result = await response.json();
    console.log('Result:', result);
  } catch (error) {
    console.error('Test failed:', error);
  }
}

// Usage: testRemoveUsedPost('some-video-job-id')
console.log('Run: testRemoveUsedPost("VIDEO_JOB_ID_HERE")'); 