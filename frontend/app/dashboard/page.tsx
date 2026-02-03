'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Copy,
  Eye,
  EyeOff,
  RefreshCw,
  Radio,
  Users,
  Clock,
  AlertCircle
} from 'lucide-react';
import { api } from '@/lib/api';
import { useStore } from '@/lib/store';
import { socketClient } from '@/lib/socket';
import toast from 'react-hot-toast';

// Platform icons mapping
const platformColors: Record<string, string> = {
  youtube: 'text-red-500 bg-red-500/10',
  twitch: 'text-purple-500 bg-purple-500/10',
  facebook: 'text-blue-500 bg-blue-500/10',
  rumble: 'text-green-500 bg-green-500/10',
  kick: 'text-green-400 bg-green-400/10',
  custom: 'text-gray-400 bg-gray-400/10'
};

export default function DashboardPage() {
  const { user, streamStatus, setStreamStatus, destinations, setDestinations } =
    useStore();
  const [showStreamKey, setShowStreamKey] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  // Fetch stream key info
  const { data: streamKeyData } = useQuery({
    queryKey: ['streamKey'],
    queryFn: () => api.getStreamKey()
  });

  // Fetch destinations
  const { data: destinationsData, refetch: refetchDestinations } = useQuery({
    queryKey: ['destinations'],
    queryFn: () => api.getDestinations()
  });

  // Fetch stream status
  const { data: statusData, refetch: refetchStatus } = useQuery({
    queryKey: ['streamStatus'],
    queryFn: () => api.getStreamStatus(),
    refetchInterval: streamStatus.isLive ? 5000 : false
  });

  useEffect(() => {
    if (destinationsData?.destinations) {
      setDestinations(destinationsData.destinations);
    }
  }, [destinationsData]);

  useEffect(() => {
    if (statusData) {
      setStreamStatus(statusData);
    }
  }, [statusData]);

  // Socket event handlers
  useEffect(() => {
    const unsubStarted = socketClient.onStreamStarted((data) => {
      toast.success('Stream started!');
      refetchStatus();
    });

    const unsubEnded = socketClient.onStreamEnded((data) => {
      toast('Stream ended');
      refetchStatus();
    });

    const unsubDestLive = socketClient.onDestinationLive((data) => {
      toast.success(`Connected to ${data.platform}`);
      refetchStatus();
    });

    const unsubDestError = socketClient.onDestinationError((data) => {
      toast.error(`${data.platform} error: ${data.error}`);
      refetchStatus();
    });

    return () => {
      unsubStarted();
      unsubEnded();
      unsubDestLive();
      unsubDestError();
    };
  }, []);

  const copyToClipboard = async (text: string, type: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(type);
    toast.success('Copied to clipboard!');
    setTimeout(() => setCopied(null), 2000);
  };

  const regenerateKey = async () => {
    if (
      !confirm(
        'Are you sure? This will invalidate your current stream key. You will need to update it in OBS.'
      )
    ) {
      return;
    }
    try {
      const { streamKey } = await api.regenerateStreamKey();
      toast.success('Stream key regenerated');
      // Refresh the page to get new key
      window.location.reload();
    } catch (error: any) {
      toast.error(error.message);
    }
  };

  const toggleDestination = async (destId: string, isEnabled: boolean) => {
    try {
      await api.updateDestination(destId, { isEnabled: !isEnabled });
      refetchDestinations();
      toast.success(`Destination ${!isEnabled ? 'enabled' : 'disabled'}`);
    } catch (error: any) {
      toast.error(error.message);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold">Dashboard</h1>

      {/* Stream Status Banner */}
      {streamStatus.isLive && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 bg-red-500 rounded-full animate-pulse-live" />
            <span className="font-semibold text-red-400">LIVE</span>
          </div>
          <div className="flex-1">
            <p className="text-sm text-gray-400">
              Streaming to{' '}
              {streamStatus.destinations?.filter((d) => d.status === 'live')
                .length || 0}{' '}
              destination(s)
            </p>
          </div>
          <button
            onClick={() => api.stopStream().then(() => refetchStatus())}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg text-sm font-medium"
          >
            Stop Stream
          </button>
        </div>
      )}

      {/* Stream Settings */}
      <div className="bg-dark-800/50 rounded-xl border border-white/10 p-6">
        <h2 className="text-lg font-semibold mb-4">Stream Settings</h2>

        <div className="space-y-4">
          {/* Server URL */}
          <div>
            <label className="block text-sm text-gray-400 mb-2">
              Server URL
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={streamKeyData?.rtmpUrl || ''}
                className="flex-1 px-4 py-3 bg-dark-900 border border-white/10 rounded-lg text-sm font-mono"
              />
              <button
                onClick={() =>
                  copyToClipboard(streamKeyData?.rtmpUrl || '', 'url')
                }
                className={`p-3 rounded-lg transition-colors ${
                  copied === 'url'
                    ? 'bg-green-500/20 text-green-400'
                    : 'bg-dark-700 hover:bg-dark-600'
                }`}
              >
                <Copy className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Stream Key */}
          <div>
            <label className="block text-sm text-gray-400 mb-2">
              Stream Key
            </label>
            <div className="flex items-center gap-2">
              <input
                type={showStreamKey ? 'text' : 'password'}
                readOnly
                value={user?.streamKey || ''}
                className="flex-1 px-4 py-3 bg-dark-900 border border-white/10 rounded-lg text-sm font-mono"
              />
              <button
                onClick={() => setShowStreamKey(!showStreamKey)}
                className="p-3 bg-dark-700 hover:bg-dark-600 rounded-lg transition-colors"
              >
                {showStreamKey ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
              <button
                onClick={() => copyToClipboard(user?.streamKey || '', 'key')}
                className={`p-3 rounded-lg transition-colors ${
                  copied === 'key'
                    ? 'bg-green-500/20 text-green-400'
                    : 'bg-dark-700 hover:bg-dark-600'
                }`}
              >
                <Copy className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center gap-4 mt-2">
              <button
                onClick={regenerateKey}
                className="text-sm text-primary-400 hover:text-primary-300 flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" />
                Regenerate
              </button>
              <p className="text-xs text-gray-500">
                Never share your stream key
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Destinations */}
      <div className="bg-dark-800/50 rounded-xl border border-white/10 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Streaming Destinations</h2>
          <a
            href="/dashboard/destinations"
            className="text-sm text-primary-400 hover:text-primary-300"
          >
            Manage destinations
          </a>
        </div>

        {destinations.length === 0 ? (
          <div className="text-center py-8">
            <Radio className="w-12 h-12 text-gray-600 mx-auto mb-3" />
            <p className="text-gray-400 mb-4">No destinations configured</p>
            <a
              href="/dashboard/destinations"
              className="inline-block px-4 py-2 bg-primary-600 hover:bg-primary-700 rounded-lg text-sm font-medium"
            >
              Add Destination
            </a>
          </div>
        ) : (
          <div className="space-y-3">
            {destinations.map((dest: any) => {
              const statusInfo = streamStatus.destinations?.find(
                (d) => d.id === dest.id
              );
              const isLive = statusInfo?.status === 'live';
              const colors = platformColors[dest.platform] || platformColors.custom;

              return (
                <div
                  key={dest.id}
                  className="flex items-center justify-between p-4 bg-dark-900/50 rounded-lg border border-white/5"
                >
                  <div className="flex items-center gap-4">
                    <div
                      className={`w-10 h-10 rounded-lg flex items-center justify-center ${colors}`}
                    >
                      <span className="font-bold">
                        {dest.platform.charAt(0).toUpperCase()}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium">{dest.name}</p>
                      <p className="text-sm text-gray-500 capitalize">
                        {dest.platform}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    {streamStatus.isLive && (
                      <div className="flex items-center gap-2">
                        {isLive ? (
                          <>
                            <span className="w-2 h-2 bg-green-500 rounded-full" />
                            <span className="text-sm text-green-400">Live</span>
                            {statusInfo?.viewerCount !== undefined && (
                              <span className="text-sm text-gray-400 flex items-center gap-1">
                                <Users className="w-3 h-3" />
                                {statusInfo.viewerCount}
                              </span>
                            )}
                          </>
                        ) : statusInfo?.status === 'connecting' ? (
                          <>
                            <span className="w-2 h-2 bg-yellow-500 rounded-full animate-pulse" />
                            <span className="text-sm text-yellow-400">
                              Connecting...
                            </span>
                          </>
                        ) : statusInfo?.status === 'error' ? (
                          <>
                            <AlertCircle className="w-4 h-4 text-red-500" />
                            <span className="text-sm text-red-400">Error</span>
                          </>
                        ) : null}
                      </div>
                    )}

                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={dest.is_enabled}
                        onChange={() =>
                          toggleDestination(dest.id, dest.is_enabled)
                        }
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-dark-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600"></div>
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick Stats */}
      {streamStatus.isLive && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <StatCard
            icon={<Users className="w-5 h-5" />}
            label="Total Viewers"
            value={
              streamStatus.destinations?.reduce(
                (sum, d) => sum + (d.viewerCount || 0),
                0
              ) || 0
            }
          />
          <StatCard
            icon={<Radio className="w-5 h-5" />}
            label="Active Destinations"
            value={
              streamStatus.destinations?.filter((d) => d.status === 'live')
                .length || 0
            }
          />
          <StatCard
            icon={<Clock className="w-5 h-5" />}
            label="Stream Duration"
            value={formatDuration(streamStatus.startedAt)}
          />
        </div>
      )}
    </div>
  );
}

function StatCard({
  icon,
  label,
  value
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
}) {
  return (
    <div className="bg-dark-800/50 rounded-xl border border-white/10 p-4">
      <div className="flex items-center gap-3 text-gray-400 mb-2">
        {icon}
        <span className="text-sm">{label}</span>
      </div>
      <p className="text-2xl font-bold">{value}</p>
    </div>
  );
}

function formatDuration(startedAt?: Date): string {
  if (!startedAt) return '0:00';
  const start = new Date(startedAt).getTime();
  const now = Date.now();
  const seconds = Math.floor((now - start) / 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${minutes}:${secs.toString().padStart(2, '0')}`;
}
