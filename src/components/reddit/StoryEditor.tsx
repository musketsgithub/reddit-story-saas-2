import React, { useState, useEffect } from 'react';
import { Clock, Edit3, Eye, RotateCcw, FileText, AlertCircle, CheckCircle } from 'lucide-react';
import { getBaseUrl } from '@/lib/utils';

interface StoryEditorProps {
  storyId: string;
  subreddit: string;
  onContinue: (editedStory: string) => void;
}

interface StoryData {
  id: string;
  title: string;
  selftext: string;
  author: string;
  subreddit: string;
  virality_score: number;
  score: number;
  num_comments: number;
}

export function StoryEditor({ storyId, subreddit, onContinue }: StoryEditorProps) {
  const [story, setStory] = useState<StoryData | null>(null);
  const [editedText, setEditedText] = useState('');
  const [originalText, setOriginalText] = useState('');
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [wordCount, setWordCount] = useState(0);
  const [estimatedDuration, setEstimatedDuration] = useState(0);

  const API_BASE_URL = getBaseUrl();

  useEffect(() => {
    fetchStory();
  }, [storyId]);

  useEffect(() => {
    if (editedText) {
      const words = editedText.trim().split(/\s+/).length;
      setWordCount(words);
      // Estimate 150 words per minute for speech
      setEstimatedDuration(Math.ceil(words / 150 * 60));
    }
  }, [editedText]);

  const fetchStory = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/story/${storyId}`);
      if (!response.ok) throw new Error('Failed to fetch story');

      const data = await response.json();
      setStory(data);
      setOriginalText(data.selftext);
      setEditedText(data.selftext);
    } catch (error) {
      console.error('Error fetching story:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setEditedText(originalText);
    setIsEditing(false);
  };

  const handleContinue = () => {
    onContinue(editedText);
  };

  const formatDuration = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  const getViralityColor = (score: number) => {
    if (score >= 80) return 'text-green-600 bg-green-100';
    if (score >= 60) return 'text-yellow-600 bg-yellow-100';
    if (score >= 40) return 'text-orange-600 bg-orange-100';
    return 'text-red-600 bg-red-100';
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!story) {
    return (
      <div className="text-center py-12">
        <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
        <p className="text-gray-500">Story not found</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Story Header */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="flex items-start justify-between mb-4">
          <div className="flex-1">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">{story.title}</h2>
            <div className="flex items-center gap-4 text-sm text-gray-600">
              <span>by u/{story.author}</span>
              <span>r/{story.subreddit}</span>
              <span>{story.score} upvotes</span>
              <span>{story.num_comments} comments</span>
            </div>
          </div>
          <div className={`px-3 py-1 rounded-full text-sm font-medium ${getViralityColor(story.virality_score)}`}>
            {story.virality_score}/100 Viral Score
          </div>
        </div>

        {/* Story Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-gray-50 rounded-lg">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-600" />
            <div>
              <div className="text-sm font-medium text-gray-700">Word Count</div>
              <div className="text-lg font-bold text-gray-900">{wordCount}</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-green-600" />
            <div>
              <div className="text-sm font-medium text-gray-700">Estimated Duration</div>
              <div className="text-lg font-bold text-gray-900">{formatDuration(estimatedDuration)}</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-purple-600" />
            <div>
              <div className="text-sm font-medium text-gray-700">Status</div>
              <div className="text-lg font-bold text-gray-900">
                {editedText !== originalText ? 'Modified' : 'Original'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Story Editor */}
      <div className="bg-white rounded-lg shadow-md">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900">Story Content</h3>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsEditing(!isEditing)}
              className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                isEditing 
                  ? 'bg-blue-100 text-blue-700' 
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {isEditing ? <Eye className="w-4 h-4" /> : <Edit3 className="w-4 h-4" />}
              {isEditing ? 'Preview' : 'Edit'}
            </button>
            {editedText !== originalText && (
              <button
                onClick={handleReset}
                className="flex items-center gap-2 px-3 py-2 bg-gray-100 text-gray-700 rounded-md text-sm font-medium hover:bg-gray-200 transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                Reset
              </button>
            )}
          </div>
        </div>

        <div className="p-6">
          {isEditing ? (
            <div className="space-y-4">
              <textarea
                value={editedText}
                onChange={(e) => setEditedText(e.target.value)}
                className="w-full h-96 p-4 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                placeholder="Edit your story here..."
              />
              <div className="text-sm text-gray-500">
                💡 <strong>Tips:</strong> Remove unnecessary details, fix typos, and ensure the story flows well for narration.
              </div>
            </div>
          ) : (
            <div className="prose max-w-none">
              <div className="whitespace-pre-wrap text-gray-800 leading-relaxed">
                {editedText}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Quality Guidelines */}
      <div className="bg-blue-50 rounded-lg p-6">
        <h4 className="text-lg font-semibold text-blue-900 mb-3">Quality Guidelines</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-green-600" />
              <span className="text-gray-700">Keep personal details and names</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-green-600" />
              <span className="text-gray-700">Maintain the story's emotional impact</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-green-600" />
              <span className="text-gray-700">Fix grammar and spelling errors</span>
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-orange-600" />
              <span className="text-gray-700">Remove excessive tangents</span>
            </div>
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-orange-600" />
              <span className="text-gray-700">Aim for 2-4 minute duration</span>
            </div>
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-orange-600" />
              <span className="text-gray-700">Ensure clear narrative flow</span>
            </div>
          </div>
        </div>
      </div>

      {/* Continue Button */}
      <div className="flex justify-center">
        <button
          onClick={handleContinue}
          disabled={!editedText.trim()}
          className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white font-medium py-3 px-8 rounded-lg transition-colors flex items-center gap-2"
        >
          Continue to Audio Options
          <Clock className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}