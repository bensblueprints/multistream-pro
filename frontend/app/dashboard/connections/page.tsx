'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Link2,
  Unlink,
  ExternalLink,
  Check,
  AlertCircle,
  Youtube,
  Twitch,
  Facebook,
  Radio,
  Loader2,
  RefreshCw
} from 'lucide-react';
import { api } from '@/lib/api';
import toast from 'react-hot-toast';

interface Connection {
  id: string;
  platform: string;
  platformUserId: string;
  platformUsername: string;
  isActive: boolean;
  expiresAt: string | null;
  connectedAt: string;
}

const platformConfig = [
  {
    id: 'youtube',
    name: 'YouTube',
    icon: Youtube,
    color: 'text-red-500',
    bgColor: 'bg-red-500/10',
    description: 'Stream to your YouTube channel with automatic scheduling',
    features: ['Live streaming', 'Automatic titles', 'Chat integration']
  },
  {
    id: 'twitch',
    name: 'Twitch',
    icon: Twitch,
    color: 'text-purple-500',
    bgColor: 'bg-purple-500/10',
    description: 'Connect your Twitch account for seamless streaming',
    features: ['Live streaming', 'Stream titles', 'Category selection']
  },
  {
    id: 'facebook',
    name: 'Facebook',
    icon: Facebook,
    color: 'text-blue-500',
    bgColor: 'bg-blue-500/10',
    description: 'Stream to Facebook Pages and personal profiles',
    features: ['Page streaming', 'Profile streaming', 'Groups']
  },
  {
    id: 'rumble',
    name: 'Rumble',
    icon: Radio,
    color: 'text-green-500',
    bgColor: 'bg-green-500/10',
    description: 'Manual stream key required (no OAuth available)',
    features: ['Live streaming'],
    manual: true
  },
  {
    id: 'kick',
    name: 'Kick',
    icon: Radio,
    color: 'text-green-400',
    bgColor: 'bg-green-400/10',
    description: 'Manual stream key required (no OAuth available)',
    features: ['Live streaming'],
    manual: true
  }
];

export default function ConnectionsPage() {
  const queryClient = useQueryClient();
  const [connecting, setConnecting] = useState<string | null>(null);

  // Fetch connections
  const { data, isLoading } = useQuery({
    queryKey: ['connections'],
    queryFn: () => api.getConnections()
  });

  const connections: Connection[] = data?.connections || [];

  // Disconnect mutation
  const disconnectMutation = useMutation({
    mutationFn: (platform: string) => api.disconnectPlatform(platform),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['connections'] });
      toast.success('Platform disconnected');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to disconnect');
    }
  });

  const getConnection = (platformId: string): Connection | undefined => {
    return connections.find((c) => c.platform === platformId);
  };

  const handleConnect = async (platformId: string) => {
    setConnecting(platformId);
    try {
      const { authUrl } = await api.getAuthUrl(platformId);
      // Open OAuth popup
      const popup = window.open(
        authUrl,
        'oauth',
        'width=600,height=700,left=200,top=100'
      );

      // Listen for OAuth callback
      const handleMessage = (event: MessageEvent) => {
        if (event.data.type === 'oauth-callback') {
          if (event.data.success) {
            queryClient.invalidateQueries({ queryKey: ['connections'] });
            toast.success(`Connected to ${platformId}!`);
          } else {
            toast.error(event.data.error || 'OAuth failed');
          }
          popup?.close();
          window.removeEventListener('message', handleMessage);
          setConnecting(null);
        }
      };

      window.addEventListener('message', handleMessage);

      // Check if popup was closed without completing OAuth
      const checkClosed = setInterval(() => {
        if (popup?.closed) {
          clearInterval(checkClosed);
          window.removeEventListener('message', handleMessage);
          setConnecting(null);
        }
      }, 500);
    } catch (error: any) {
      toast.error(error.message || 'Failed to start connection');
      setConnecting(null);
    }
  };

  const handleDisconnect = (platformId: string, platformName: string) => {
    if (
      confirm(
        `Disconnect ${platformName}? You'll need to reconnect to stream to this platform.`
      )
    ) {
      disconnectMutation.mutate(platformId);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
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
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Platform Connections</h1>
        <p className="text-gray-400 mt-1">
          Connect your streaming accounts to enable automatic setup and
          management
        </p>
      </div>

      {/* Info Banner */}
      <div className="bg-primary-500/10 border border-primary-500/30 rounded-xl p-4 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-primary-400 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-sm text-primary-200">
            <strong>OAuth vs Manual:</strong> Connected platforms can
            automatically set stream titles, categories, and more. Platforms
            without OAuth support require manual stream key entry in the
            Destinations page.
          </p>
        </div>
      </div>

      {/* Platforms Grid */}
      <div className="grid gap-4">
        {platformConfig.map((platform) => {
          const connection = getConnection(platform.id);
          const isConnected = !!connection && connection.isActive;
          const Icon = platform.icon;

          return (
            <div
              key={platform.id}
              className="bg-dark-800/50 rounded-xl border border-white/10 p-6"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-4">
                  <div
                    className={`w-14 h-14 rounded-xl flex items-center justify-center ${platform.bgColor}`}
                  >
                    <Icon className={`w-7 h-7 ${platform.color}`} />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <h3 className="font-semibold text-lg">{platform.name}</h3>
                      {isConnected ? (
                        <span className="flex items-center gap-1 px-2 py-0.5 text-xs rounded-full bg-green-500/20 text-green-400">
                          <Check className="w-3 h-3" />
                          Connected
                        </span>
                      ) : platform.manual ? (
                        <span className="px-2 py-0.5 text-xs rounded-full bg-yellow-500/20 text-yellow-400">
                          Manual Setup
                        </span>
                      ) : null}
                    </div>
                    <p className="text-sm text-gray-400 mt-1">
                      {platform.description}
                    </p>

                    {/* Features */}
                    <div className="flex flex-wrap gap-2 mt-3">
                      {platform.features.map((feature) => (
                        <span
                          key={feature}
                          className="px-2 py-1 text-xs bg-dark-700 rounded text-gray-400"
                        >
                          {feature}
                        </span>
                      ))}
                    </div>

                    {/* Connection Details */}
                    {isConnected && connection && (
                      <div className="mt-4 p-3 bg-dark-900/50 rounded-lg">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-medium">
                              {connection.platformUsername}
                            </p>
                            <p className="text-xs text-gray-500">
                              Connected {formatDate(connection.connectedAt)}
                            </p>
                          </div>
                          {connection.expiresAt && (
                            <p className="text-xs text-gray-500">
                              Expires {formatDate(connection.expiresAt)}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {platform.manual ? (
                    <a
                      href="/dashboard/destinations"
                      className="flex items-center gap-2 px-4 py-2 bg-dark-700 hover:bg-dark-600 rounded-lg text-sm font-medium transition-colors"
                    >
                      <ExternalLink className="w-4 h-4" />
                      Add Stream Key
                    </a>
                  ) : isConnected ? (
                    <>
                      <button
                        onClick={() => handleConnect(platform.id)}
                        disabled={connecting === platform.id}
                        className="flex items-center gap-2 px-3 py-2 bg-dark-700 hover:bg-dark-600 rounded-lg text-sm transition-colors"
                        title="Refresh connection"
                      >
                        {connecting === platform.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <RefreshCw className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        onClick={() =>
                          handleDisconnect(platform.id, platform.name)
                        }
                        disabled={disconnectMutation.isPending}
                        className="flex items-center gap-2 px-4 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-lg text-sm font-medium transition-colors"
                      >
                        <Unlink className="w-4 h-4" />
                        Disconnect
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => handleConnect(platform.id)}
                      disabled={connecting === platform.id}
                      className="flex items-center gap-2 px-4 py-2 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 rounded-lg text-sm font-medium transition-colors"
                    >
                      {connecting === platform.id ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Connecting...
                        </>
                      ) : (
                        <>
                          <Link2 className="w-4 h-4" />
                          Connect
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Help Section */}
      <div className="bg-dark-800/50 rounded-xl border border-white/10 p-6">
        <h3 className="font-semibold mb-3">Need Help?</h3>
        <div className="space-y-2 text-sm text-gray-400">
          <p>
            <strong className="text-gray-300">YouTube:</strong> Make sure you
            have a verified YouTube channel with live streaming enabled.
          </p>
          <p>
            <strong className="text-gray-300">Twitch:</strong> You'll need an
            active Twitch account with streaming capability.
          </p>
          <p>
            <strong className="text-gray-300">Facebook:</strong> Enable live
            video permissions for the pages you want to stream to.
          </p>
          <p>
            <strong className="text-gray-300">Rumble/Kick:</strong> Get your
            stream key from the platform's dashboard and add it as a destination.
          </p>
        </div>
      </div>
    </div>
  );
}
