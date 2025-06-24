'use client'

import React, { useState, useEffect } from 'react';
import { Search, TrendingUp, Clock, MessageCircle, ThumbsUp, Star, Filter, RefreshCw, ExternalLink, Calendar } from 'lucide-react';
import { RedditPost, StoryFilters, SubredditInfo, StorySelectorProps } from '@/types/reddit';
import { filterUnusedPostsForUser, type RedditPostInfo } from '@/lib/usedPosts';
import { useAuth } from '@/components/auth/AuthProvider';

const API_BASE_URL = 'https://reddit-saas-backend.onrender.com';

export function StorySelector({ defaultSubreddit, onStorySelect }: any) {
  const { user } = useAuth();
  const [stories, setStories] = useState<RedditPost[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedStory, setSelectedStory] = useState<RedditPost | null>(null);
  const [filters, setFilters] = useState<StoryFilters>({
    subreddit: defaultSubreddit,
    sort: 'hot',
    timeframe: 'week',
    limit: 15
  });

  const sortOptions = [
    { value: 'hot' as const, label: 'Hot', icon: TrendingUp },
    { value: 'new' as const, label: 'New', icon: Clock },
    { value: 'top' as const, label: 'Top', icon: Star },
    { value: 'rising' as const, label: 'Rising', icon: TrendingUp }
  ];

  const timeframeOptions = [
    { value: 'day' as const, label: 'Today' },
    { value: 'week' as const, label: 'This Week' },
    { value: 'month' as const, label: 'This Month' },
    { value: 'year' as const, label: 'This Year' },
    { value: 'all' as const, label: 'All Time' }
  ];

  // Fetch stories when filters change
  useEffect(() => {
    fetchStories();
  }, [filters]);

  // Update subreddit when defaultSubreddit changes
  useEffect(() => {
    setFilters(prev => ({ ...prev, subreddit: defaultSubreddit }));
  }, [defaultSubreddit]);

  const fetchRecommendedSubreddits = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/subreddits/recommended`);
      const data = await response.json();
      setRecommendedSubreddits(data.story_subreddits || []);
    } catch (error) {
      console.error('Error fetching subreddits:', error);
    }
  };

  const fetchStories = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        subreddit: filters.subreddit,
        sort: filters.sort,
        timeframe: filters.timeframe,
        limit: filters.limit.toString()
      });

      console.log('Making request to:', `${API_BASE_URL}/api/stories?${params}`);
      const response = await fetch(`${API_BASE_URL}/api/stories?${params}`);
      console.log('Response status:', response.status);
      if (!response.ok) throw new Error('Failed to fetch stories');

      const data = await response.json();
      console.log('Response data:', data);
      
      // Convert stories to RedditPostInfo format for filtering
      const formattedStories: RedditPostInfo[] = data.map((story: RedditPost) => ({
        id: story.id,
        title: story.title,
        permalink: story.permalink,
        author: story.author,
        score: story.score,
        virality_score: story.virality_score,
        subreddit: filters.subreddit
      }));

      // Filter out already used posts for this user
      if (!user?.id) {
        console.log('No user found, skipping used posts filtering');
        setStories(data);
        return;
      }

      const unusedStories = await filterUnusedPostsForUser(formattedStories, user.id);
      console.log(`Story selector: Found ${data.length} stories, ${unusedStories.length} are unused for user ${user.id}`);

      // Get the unused story IDs
      const unusedStoryIds = new Set(unusedStories.map(s => s.id));
      
      // Filter the original data to only include unused stories
      const filteredData = data.filter((story: RedditPost) => unusedStoryIds.has(story.id));
      
      setStories(filteredData);
    } catch (error) {
      console.error('Error fetching stories:', error);
      setStories([]);
    } finally {
      setLoading(false);
    }
  };

  const formatTimeAgo = (timestamp: number) => {
    const now = Date.now() / 1000;
    const diff = now - timestamp;
    const hours = Math.floor(diff / 3600);
    const days = Math.floor(diff / 86400);

    if (days > 0) return `${days}d ago`;
    if (hours > 0) return `${hours}h ago`;
    return 'Just now';
  };

  const getViralityColor = (score: number) => {
    if (score >= 80) return 'text-green-600 bg-green-100';
    if (score >= 60) return 'text-yellow-600 bg-yellow-100';
    if (score >= 40) return 'text-orange-600 bg-orange-100';
    return 'text-red-600 bg-red-100';
  };

  const truncateText = (text: string, maxLength: number = 200) => {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="text-center space-y-4">
        <h2 className="text-2xl font-bold text-gray-900">Select Your Story</h2>
        <p className="text-lg text-gray-600">Choose a viral story from r/{filters.subreddit} to create your video</p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-md p-6 space-y-4">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Filter className="w-5 h-5" />
          Filters
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Sort Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Sort By
            </label>
            <select
              value={filters.sort}
              onChange={(e) => setFilters(prev => ({ ...prev, sort: e.target.value as StoryFilters['sort'] }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {sortOptions.map(option => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          {/* Timeframe Selection (only show for 'top' sort) */}
          {filters.sort === 'top' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Timeframe
              </label>
              <select
                value={filters.timeframe}
                onChange={(e) => setFilters(prev => ({ ...prev, timeframe: e.target.value as StoryFilters['timeframe'] }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {timeframeOptions.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                  ))}
              </select>
            </div>
          )}

          {/* Limit Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Number of Stories
            </label>
            <select
              value={filters.limit}
              onChange={(e) => setFilters(prev => ({ ...prev, limit: parseInt(e.target.value) }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value={5}>5 stories</option>
              <option value={10}>10 stories</option>
              <option value={15}>15 stories</option>
              <option value={20}>20 stories</option>
              <option value={25}>25 stories</option>
            </select>
          </div>
        </div>

        {/* Refresh Button */}
        <div className="flex justify-end">
          <button
            onClick={fetchStories}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Loading...' : 'Refresh Stories'}
          </button>
        </div>
      </div>

      {/* Stories Grid */}
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-bold text-gray-900">
            Stories from r/{filters.subreddit}
          </h3>
          <div className="text-sm text-gray-600">
            {stories.length} stories found
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center items-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          </div>
        ) : stories.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-500">No stories found. Try different filters.</p>
          </div>
        ) : (
          <div className="grid gap-6">
            {stories.map((story) => (
              <div
                key={story.id}
                className={`bg-white rounded-lg shadow-md p-6 cursor-pointer transition-all duration-200 hover:shadow-lg border-2 ${
                  selectedStory?.id === story.id ? 'border-blue-500 bg-blue-50' : 'border-transparent'
                }`}
                onClick={() => setSelectedStory(story)}
              >
                <div className="space-y-4">
                  {/* Header */}
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h4 className="text-lg font-semibold text-gray-900 mb-2">
                        {story.title}
                      </h4>
                      <div className="flex items-center gap-4 text-sm text-gray-600">
                        <span>by u/{story.author}</span>
                        <span className="flex items-center gap-1">
                          <Calendar className="w-4 h-4" />
                          {formatTimeAgo(story.created_utc)}
                        </span>
                      </div>
                    </div>

                    {/* Virality Score */}
                    <div className={`px-3 py-1 rounded-full text-sm font-medium ${getViralityColor(story.virality_score)}`}>
                      {story.virality_score}/100
                    </div>
                  </div>

                  {/* Content Preview */}
                  <div className="text-gray-700">
                    {truncateText(story.selftext, 300)}
                  </div>

                  {/* Metrics */}
                  <div className="flex items-center gap-6 text-sm text-gray-600">
                    <div className="flex items-center gap-1">
                      <ThumbsUp className="w-4 h-4" />
                      <span>{story.score}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <MessageCircle className="w-4 h-4" />
                      <span>{story.num_comments}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <TrendingUp className="w-4 h-4" />
                      <span>{Math.round(story.upvote_ratio * 100)}% upvoted</span>
                    </div>
                    <a
                      href={story.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-blue-600 hover:text-blue-800"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <ExternalLink className="w-4 h-4" />
                      View on Reddit
                    </a>
                  </div>

                  {/* AI Reasoning */}
                  {story.ai_reasoning && (
                    <div className="bg-gray-50 rounded-lg p-3">
                      <div className="text-sm font-medium text-gray-700 mb-1">AI Analysis:</div>
                      <div className="text-sm text-gray-600">{story.ai_reasoning}</div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Fixed Continue Button */}
      {selectedStory && (
        <div className="fixed bottom-0 left-0 right-0 w-full p-4 bg-white shadow-lg z-50 flex justify-center">
          <div className="flex items-center gap-4 max-w-4xl w-full">
            <div className="flex-1 text-sm text-gray-600">
              <strong>Selected:</strong> {truncateText(selectedStory.title, 50)}
              <span className={`ml-2 px-2 py-1 rounded text-xs ${getViralityColor(selectedStory.virality_score)}`}>
                {selectedStory.virality_score}/100
              </span>
            </div>
            <button
              onClick={async () => {
                // Additional check before proceeding
                if (user?.id && selectedStory) {
                  try {
                    const response = await fetch(`/api/videos/check-existing?storyId=${selectedStory.id}&userId=${user.id}`);
                    if (response.ok) {
                      const result = await response.json();
                      if (result.hasExistingJob) {
                        alert('A video has already been created for this story. Please select a different story.');
                        return;
                      }
                    }
                  } catch (error) {
                    console.log('Error checking existing job:', error);
                  }
                }
                onStorySelect(selectedStory);
              }}
              className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-8 rounded-lg transition-colors flex items-center"
            >
              Continue to Customize
              <Calendar className="ml-2 h-5 w-5 rotate-180" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}