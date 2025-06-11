'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Suspense } from 'react';

function VideoStatusContent() {
  const searchParams = useSearchParams();
  const jobId = searchParams.get('jobId');

  // You could add state here to fetch and display detailed job status
  // const [jobStatus, setJobStatus] = useState(null);

  // useEffect(() => {
  //   if (jobId) {
  //     // Fetch job status from your backend API using jobId
  //     // Example: fetch(`/api/video/status?jobId=${jobId}`)
  //     // .then(res => res.json())
  //     // .then(data => setJobStatus(data));
  //   }
  // }, [jobId]);

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">Video Generation Status</h1>

      {!jobId ? (
        <p className="text-red-600">Error: No job ID provided.</p>
      ) : (
        <div className="bg-white shadow rounded-lg p-6">
          <p className="text-lg font-semibold text-gray-800">Job ID: {jobId}</p>
          <p className="text-gray-600 mt-2">Checking status for job {jobId}...</p>
          {/* Display detailed status here when fetched */}
          {/* {jobStatus && ( */}
          {/*   <div className="mt-4"> */}
          {/*     <p>Status: {jobStatus.status}</p> */}
          {/*     <p>Progress: {jobStatus.progress}%</p> */}
          {/*   </div> */}
          {/* )} */}
          <p className="text-gray-600 mt-4">Your video is being generated in the background. You can check its status later on this page or the &quot;My Videos&quot; page.</p>
        </div>
      )}
    </div>
  );
}

export default function VideoStatusPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gray-50 p-8">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500 mx-auto"></div>
      </div>
    }>
      <VideoStatusContent />
    </Suspense>
  );
} 