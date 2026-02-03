'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Trash2,
  Edit2,
  Eye,
  EyeOff,
  Check,
  X,
  Youtube,
  Twitch,
  Facebook,
  Radio,
  Loader2
} from 'lucide-react';
import { api } from '@/lib/api';
import toast from 'react-hot-toast';

const platforms = [
  { id: 'youtube', name: 'YouTube', icon: Youtube, color: 'text-red-500 bg-red-500/10' },
  { id: 'twitch', name: 'Twitch', icon: Twitch, color: 'text-purple-500 bg-purple-500/10' },
  { id: 'facebook', name: 'Facebook', icon: Facebook, color: 'text-blue-500 bg-blue-500/10' },
  { id: 'rumble', name: 'Rumble', icon: Radio, color: 'text-green-500 bg-green-500/10' },
  { id: 'kick', name: 'Kick', icon: Radio, color: 'text-green-400 bg-green-400/10' },
  { id: 'custom', name: 'Custom RTMP', icon: Radio, color: 'text-gray-400 bg-gray-400/10' }
];

const platformRtmpUrls: Record<string, string> = {
  youtube: 'rtmp://a.rtmp.youtube.com/live2',
  twitch: 'rtmp://live.twitch.tv/app',
  facebook: 'rtmps://live-api-s.facebook.com:443/rtmp',
  rumble: 'rtmp://live.rumble.com/live',
  kick: 'rtmp://ingest.kick.com/live',
  custom: ''
};

interface Destination {
  id: string;
  name: string;
  platform: string;
  rtmp_url: string;
  stream_key: string;
  is_enabled: boolean;
}

export default function DestinationsPage() {
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showKeys, setShowKeys] = useState<Record<string, boolean>>({});
  const [formData, setFormData] = useState({
    name: '',
    platform: 'youtube',
    rtmpUrl: platformRtmpUrls.youtube,
    streamKey: ''
  });

  // Fetch destinations
  const { data, isLoading } = useQuery({
    queryKey: ['destinations'],
    queryFn: () => api.getDestinations()
  });

  const destinations: Destination[] = data?.destinations || [];

  // Create mutation
  const createMutation = useMutation({
    mutationFn: (data: any) => api.createDestination(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['destinations'] });
      toast.success('Destination added!');
      closeModal();
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to add destination');
    }
  });

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      api.updateDestination(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['destinations'] });
      toast.success('Destination updated!');
      closeModal();
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to update destination');
    }
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteDestination(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['destinations'] });
      toast.success('Destination deleted');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to delete destination');
    }
  });

  const openModal = (destination?: Destination) => {
    if (destination) {
      setEditingId(destination.id);
      setFormData({
        name: destination.name,
        platform: destination.platform,
        rtmpUrl: destination.rtmp_url,
        streamKey: destination.stream_key
      });
    } else {
      setEditingId(null);
      setFormData({
        name: '',
        platform: 'youtube',
        rtmpUrl: platformRtmpUrls.youtube,
        streamKey: ''
      });
    }
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingId(null);
    setFormData({
      name: '',
      platform: 'youtube',
      rtmpUrl: platformRtmpUrls.youtube,
      streamKey: ''
    });
  };

  const handlePlatformChange = (platform: string) => {
    setFormData({
      ...formData,
      platform,
      rtmpUrl: platformRtmpUrls[platform] || ''
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const payload = {
      name: formData.name,
      platform: formData.platform,
      rtmpUrl: formData.rtmpUrl,
      streamKey: formData.streamKey
    };

    if (editingId) {
      updateMutation.mutate({ id: editingId, data: payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const handleDelete = (id: string, name: string) => {
    if (confirm(`Delete "${name}"? This action cannot be undone.`)) {
      deleteMutation.mutate(id);
    }
  };

  const toggleKeyVisibility = (id: string) => {
    setShowKeys((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const getPlatformInfo = (platformId: string) => {
    return platforms.find((p) => p.id === platformId) || platforms[5];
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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Streaming Destinations</h1>
          <p className="text-gray-400 mt-1">
            Configure where your stream will be broadcast
          </p>
        </div>
        <button
          onClick={() => openModal()}
          className="flex items-center gap-2 px-4 py-2 bg-primary-600 hover:bg-primary-700 rounded-lg font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Destination
        </button>
      </div>

      {/* Destinations List */}
      {destinations.length === 0 ? (
        <div className="bg-dark-800/50 rounded-xl border border-white/10 p-12 text-center">
          <Radio className="w-16 h-16 text-gray-600 mx-auto mb-4" />
          <h3 className="text-lg font-semibold mb-2">No destinations yet</h3>
          <p className="text-gray-400 mb-6 max-w-md mx-auto">
            Add your first streaming destination to start broadcasting to
            multiple platforms.
          </p>
          <button
            onClick={() => openModal()}
            className="inline-flex items-center gap-2 px-6 py-3 bg-primary-600 hover:bg-primary-700 rounded-lg font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Your First Destination
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {destinations.map((dest) => {
            const platform = getPlatformInfo(dest.platform);
            const PlatformIcon = platform.icon;

            return (
              <div
                key={dest.id}
                className="bg-dark-800/50 rounded-xl border border-white/10 p-6"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-4">
                    <div
                      className={`w-12 h-12 rounded-lg flex items-center justify-center ${platform.color}`}
                    >
                      <PlatformIcon className="w-6 h-6" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-3">
                        <h3 className="font-semibold text-lg">{dest.name}</h3>
                        <span
                          className={`px-2 py-0.5 text-xs rounded-full ${
                            dest.is_enabled
                              ? 'bg-green-500/20 text-green-400'
                              : 'bg-gray-500/20 text-gray-400'
                          }`}
                        >
                          {dest.is_enabled ? 'Enabled' : 'Disabled'}
                        </span>
                      </div>
                      <p className="text-sm text-gray-400 capitalize mt-1">
                        {platform.name}
                      </p>

                      {/* RTMP URL */}
                      <div className="mt-4 space-y-2">
                        <div>
                          <label className="text-xs text-gray-500">
                            Server URL
                          </label>
                          <p className="text-sm font-mono text-gray-300 bg-dark-900/50 px-3 py-1.5 rounded mt-1">
                            {dest.rtmp_url}
                          </p>
                        </div>

                        {/* Stream Key */}
                        <div>
                          <label className="text-xs text-gray-500">
                            Stream Key
                          </label>
                          <div className="flex items-center gap-2 mt-1">
                            <p className="flex-1 text-sm font-mono text-gray-300 bg-dark-900/50 px-3 py-1.5 rounded">
                              {showKeys[dest.id]
                                ? dest.stream_key
                                : '••••••••••••••••'}
                            </p>
                            <button
                              onClick={() => toggleKeyVisibility(dest.id)}
                              className="p-1.5 hover:bg-dark-700 rounded transition-colors"
                            >
                              {showKeys[dest.id] ? (
                                <EyeOff className="w-4 h-4 text-gray-400" />
                              ) : (
                                <Eye className="w-4 h-4 text-gray-400" />
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => openModal(dest)}
                      className="p-2 hover:bg-dark-700 rounded-lg transition-colors"
                      title="Edit"
                    >
                      <Edit2 className="w-4 h-4 text-gray-400" />
                    </button>
                    <button
                      onClick={() => handleDelete(dest.id, dest.name)}
                      className="p-2 hover:bg-red-500/10 rounded-lg transition-colors"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4 text-red-400" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-dark-800 rounded-xl border border-white/10 w-full max-w-lg">
            <div className="flex items-center justify-between p-6 border-b border-white/10">
              <h2 className="text-lg font-semibold">
                {editingId ? 'Edit Destination' : 'Add Destination'}
              </h2>
              <button
                onClick={closeModal}
                className="p-1 hover:bg-dark-700 rounded transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {/* Platform Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Platform
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {platforms.map((platform) => {
                    const Icon = platform.icon;
                    return (
                      <button
                        key={platform.id}
                        type="button"
                        onClick={() => handlePlatformChange(platform.id)}
                        className={`flex flex-col items-center gap-2 p-3 rounded-lg border transition-colors ${
                          formData.platform === platform.id
                            ? 'border-primary-500 bg-primary-500/10'
                            : 'border-white/10 hover:border-white/20'
                        }`}
                      >
                        <Icon className={`w-5 h-5 ${platform.color.split(' ')[0]}`} />
                        <span className="text-xs">{platform.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Name */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Display Name
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  className="w-full px-4 py-3 bg-dark-900 border border-white/10 rounded-lg focus:outline-none focus:border-primary-500 transition-colors"
                  placeholder="My YouTube Channel"
                />
              </div>

              {/* RTMP URL */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Server URL
                </label>
                <input
                  type="text"
                  required
                  value={formData.rtmpUrl}
                  onChange={(e) =>
                    setFormData({ ...formData, rtmpUrl: e.target.value })
                  }
                  className="w-full px-4 py-3 bg-dark-900 border border-white/10 rounded-lg focus:outline-none focus:border-primary-500 transition-colors font-mono text-sm"
                  placeholder="rtmp://..."
                  readOnly={formData.platform !== 'custom'}
                />
                {formData.platform !== 'custom' && (
                  <p className="text-xs text-gray-500 mt-1">
                    Pre-filled for {getPlatformInfo(formData.platform).name}
                  </p>
                )}
              </div>

              {/* Stream Key */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Stream Key
                </label>
                <input
                  type="text"
                  required
                  value={formData.streamKey}
                  onChange={(e) =>
                    setFormData({ ...formData, streamKey: e.target.value })
                  }
                  className="w-full px-4 py-3 bg-dark-900 border border-white/10 rounded-lg focus:outline-none focus:border-primary-500 transition-colors font-mono text-sm"
                  placeholder="xxxx-xxxx-xxxx-xxxx"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Get this from your {getPlatformInfo(formData.platform).name}{' '}
                  dashboard
                </p>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={closeModal}
                  className="flex-1 px-4 py-3 bg-dark-700 hover:bg-dark-600 rounded-lg font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="flex-1 px-4 py-3 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
                >
                  {(createMutation.isPending || updateMutation.isPending) && (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  )}
                  {editingId ? 'Save Changes' : 'Add Destination'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
