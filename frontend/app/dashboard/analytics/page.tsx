'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  Users,
  Clock,
  Radio,
  TrendingUp,
  Calendar,
  Play,
  Eye,
  Loader2
} from 'lucide-react';
import { api } from '@/lib/api';

interface StreamEvent {
  id: string;
  startedAt: string;
  endedAt: string | null;
  duration: number | null;
  peakViewers: number;
  avgViewers: number;
  destinations: {
    platform: string;
    status: string;
    peakViewers: number;
  }[];
}

interface AnalyticsData {
  totalStreams: number;
  totalDuration: number;
  avgDuration: number;
  totalViewers: number;
  peakViewers: number;
  streams: StreamEvent[];
}

const platformColors: Record<string, string> = {
  youtube: 'bg-red-500',
  twitch: 'bg-purple-500',
  facebook: 'bg-blue-500',
  rumble: 'bg-green-500',
  kick: 'bg-green-400',
  custom: 'bg-gray-500'
};

export default function AnalyticsPage() {
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d'>('30d');

  // Fetch analytics
  const { data, isLoading } = useQuery({
    queryKey: ['analytics', timeRange],
    queryFn: () => api.getAnalytics(timeRange)
  });

  const analytics: AnalyticsData = data || {
    totalStreams: 0,
    totalDuration: 0,
    avgDuration: 0,
    totalViewers: 0,
    peakViewers: 0,
    streams: []
  };

  const formatDuration = (minutes: number): string => {
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins}m`;
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-primary-500" />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Analytics</h1>
          <p className="text-gray-400 mt-1">
            Track your streaming performance across all platforms
          </p>
        </div>

        {/* Time Range Selector */}
        <div className="flex items-center gap-2 bg-dark-800/50 rounded-lg p-1">
          {(['7d', '30d', '90d'] as const).map((range) => (
            <button
              key={range}
              onClick={() => setTimeRange(range)}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                timeRange === range
                  ? 'bg-primary-600 text-white'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              {range === '7d' ? '7 Days' : range === '30d' ? '30 Days' : '90 Days'}
            </button>
          ))}
        </div>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={<Play className="w-5 h-5" />}
          label="Total Streams"
          value={analytics.totalStreams}
          color="text-primary-400"
        />
        <StatCard
          icon={<Clock className="w-5 h-5" />}
          label="Total Time Streamed"
          value={formatDuration(analytics.totalDuration)}
          color="text-blue-400"
        />
        <StatCard
          icon={<Users className="w-5 h-5" />}
          label="Peak Viewers"
          value={analytics.peakViewers.toLocaleString()}
          color="text-green-400"
        />
        <StatCard
          icon={<TrendingUp className="w-5 h-5" />}
          label="Avg. Stream Duration"
          value={formatDuration(analytics.avgDuration)}
          color="text-purple-400"
        />
      </div>

      {/* Stream History */}
      <div className="bg-dark-800/50 rounded-xl border border-white/10">
        <div className="flex items-center justify-between p-6 border-b border-white/10">
          <h2 className="text-lg font-semibold">Stream History</h2>
          <span className="text-sm text-gray-400">
            {analytics.streams.length} streams
          </span>
        </div>

        {analytics.streams.length === 0 ? (
          <div className="p-12 text-center">
            <BarChart3 className="w-16 h-16 text-gray-600 mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">No streams yet</h3>
            <p className="text-gray-400 max-w-md mx-auto">
              Start streaming to see your analytics here. Connect OBS to your
              MultiStream Pro server to begin.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {analytics.streams.map((stream) => (
              <div
                key={stream.id}
                className="p-6 hover:bg-dark-700/30 transition-colors"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 bg-primary-500/10 rounded-lg flex items-center justify-center">
                      <Radio className="w-6 h-6 text-primary-400" />
                    </div>
                    <div>
                      <div className="flex items-center gap-3">
                        <p className="font-medium">
                          {formatDate(stream.startedAt)}
                        </p>
                        {!stream.endedAt && (
                          <span className="flex items-center gap-1 px-2 py-0.5 text-xs rounded-full bg-red-500/20 text-red-400">
                            <span className="w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse" />
                            Live
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-4 mt-2 text-sm text-gray-400">
                        <span className="flex items-center gap-1">
                          <Clock className="w-4 h-4" />
                          {stream.duration
                            ? formatDuration(stream.duration)
                            : 'In progress'}
                        </span>
                        <span className="flex items-center gap-1">
                          <Users className="w-4 h-4" />
                          Peak: {stream.peakViewers.toLocaleString()}
                        </span>
                        <span className="flex items-center gap-1">
                          <Eye className="w-4 h-4" />
                          Avg: {stream.avgViewers.toLocaleString()}
                        </span>
                      </div>

                      {/* Destination breakdown */}
                      <div className="flex flex-wrap gap-2 mt-3">
                        {stream.destinations.map((dest, idx) => (
                          <div
                            key={idx}
                            className="flex items-center gap-2 px-3 py-1.5 bg-dark-900/50 rounded-lg"
                          >
                            <div
                              className={`w-2 h-2 rounded-full ${
                                platformColors[dest.platform] || platformColors.custom
                              }`}
                            />
                            <span className="text-xs capitalize">
                              {dest.platform}
                            </span>
                            <span className="text-xs text-gray-500">
                              {dest.peakViewers.toLocaleString()} viewers
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Platform Breakdown */}
      {analytics.streams.length > 0 && (
        <div className="bg-dark-800/50 rounded-xl border border-white/10 p-6">
          <h2 className="text-lg font-semibold mb-4">Platform Performance</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {getPlatformStats(analytics.streams).map((platform) => (
              <div
                key={platform.name}
                className="bg-dark-900/50 rounded-lg p-4"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div
                    className={`w-3 h-3 rounded-full ${
                      platformColors[platform.name] || platformColors.custom
                    }`}
                  />
                  <span className="font-medium capitalize">{platform.name}</span>
                </div>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Streams</span>
                    <span>{platform.streamCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Total Viewers</span>
                    <span>{platform.totalViewers.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Peak Viewers</span>
                    <span>{platform.peakViewers.toLocaleString()}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  color
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  color: string;
}) {
  return (
    <div className="bg-dark-800/50 rounded-xl border border-white/10 p-5">
      <div className={`flex items-center gap-2 ${color} mb-2`}>
        {icon}
        <span className="text-sm text-gray-400">{label}</span>
      </div>
      <p className="text-2xl font-bold">{value}</p>
    </div>
  );
}

function getPlatformStats(streams: StreamEvent[]) {
  const stats: Record<
    string,
    { streamCount: number; totalViewers: number; peakViewers: number }
  > = {};

  streams.forEach((stream) => {
    stream.destinations.forEach((dest) => {
      if (!stats[dest.platform]) {
        stats[dest.platform] = {
          streamCount: 0,
          totalViewers: 0,
          peakViewers: 0
        };
      }
      stats[dest.platform].streamCount++;
      stats[dest.platform].totalViewers += dest.peakViewers;
      stats[dest.platform].peakViewers = Math.max(
        stats[dest.platform].peakViewers,
        dest.peakViewers
      );
    });
  });

  return Object.entries(stats).map(([name, data]) => ({
    name,
    ...data
  }));
}
