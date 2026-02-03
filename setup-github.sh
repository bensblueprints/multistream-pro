#!/bin/bash

# MultiStream Pro - GitHub Setup Script
# Run this after creating the repo on GitHub

echo "Setting up GitHub repository..."

# Create repo using GitHub CLI (if available)
if command -v gh &> /dev/null; then
    gh repo create multistream-pro --public --description "Self-hosted multistreaming platform - Stream to YouTube, Twitch, Rumble, and Facebook simultaneously. Alternative to Restream.io" --source=. --push
else
    echo ""
    echo "GitHub CLI not installed. Please:"
    echo "1. Go to https://github.com/new"
    echo "2. Create a new repository named 'multistream-pro'"
    echo "3. Keep it public, don't initialize with README"
    echo "4. Run: git push -u origin main"
    echo ""
fi
