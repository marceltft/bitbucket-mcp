#!/bin/bash

# Debug authentication issues

set -e

# Load environment variables from .env
if [ -f .env ]; then
    export $(cat .env | grep -v '#' | grep -v '^$' | xargs)
else
    echo "Error: .env file not found"
    exit 1
fi

echo "🔍 Debugging Authentication..."
echo "==============================="
echo ""
echo "Username: $BITBUCKET_USERNAME"
echo "Token length: ${#BITBUCKET_API_TOKEN}"
echo "Token first 10 chars: ${BITBUCKET_API_TOKEN:0:10}..."
echo ""

# Test with verbose curl to see headers
echo "Test 1: Basic curl with verbose output to /user endpoint"
echo "==========================================================="
echo ""

curl -v \
  -u "$BITBUCKET_USERNAME:$BITBUCKET_API_TOKEN" \
  "https://api.bitbucket.org/2.0/user" 2>&1 | head -50

echo ""
echo ""
echo "Test 2: Checking if token is valid format (should be base64-like)"
echo "================================================================="
# Check if token looks reasonable
if [[ $BITBUCKET_API_TOKEN =~ ^ATATT ]]; then
    echo "✅ Token format looks correct (starts with ATATT)"
else
    echo "⚠️  Token format unexpected (does not start with ATATT)"
fi

echo ""
echo "Test 3: Raw curl with explicit Authorization header"
echo "======================================================"
# Manually create the Basic Auth header
CREDENTIALS="$BITBUCKET_USERNAME:$BITBUCKET_API_TOKEN"
ENCODED=$(echo -n "$CREDENTIALS" | base64)

echo "Encoded credentials (base64): ${ENCODED:0:20}..."
echo ""

curl -i \
  -H "Authorization: Basic $ENCODED" \
  "https://api.bitbucket.org/2.0/user"
