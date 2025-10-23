#!/bin/bash

# Test authentication for Bitbucket MCP Server
# This script validates that your API Token authentication is working correctly

set -e

# Load environment variables from .env
if [ -f .env ]; then
    export $(cat .env | grep -v '#' | xargs)
else
    echo "Error: .env file not found"
    exit 1
fi

# Check required variables
if [ -z "$BITBUCKET_USERNAME" ] || [ -z "$BITBUCKET_API_TOKEN" ]; then
    echo "Error: BITBUCKET_USERNAME or BITBUCKET_API_TOKEN not set in .env"
    exit 1
fi

echo "🔐 Bitbucket Authentication Test"
echo "=================================="
echo ""

# Test 1: Get authenticated user info
echo "Test 1: Getting authenticated user information..."
echo "URL: https://api.bitbucket.org/2.0/user"
echo ""

RESPONSE=$(curl -s -w "\n%{http_code}" \
  -u "$BITBUCKET_USERNAME:$BITBUCKET_API_TOKEN" \
  "https://api.bitbucket.org/2.0/user")

HTTP_CODE=$(echo "$RESPONSE" | tail -n 1)
BODY=$(echo "$RESPONSE" | sed '$d')

echo "HTTP Status: $HTTP_CODE"
echo ""

if [ "$HTTP_CODE" = "200" ]; then
    echo "✅ Authentication successful!"
    echo ""
    echo "User details:"
    echo "$BODY" | jq '.'
    echo ""
else
    echo "❌ Authentication failed!"
    echo "Response: $BODY"
    exit 1
fi

# Test 2: List workspaces
echo "Test 2: Listing accessible workspaces..."
echo "URL: https://api.bitbucket.org/2.0/workspaces"
echo ""

RESPONSE=$(curl -s -w "\n%{http_code}" \
  -u "$BITBUCKET_USERNAME:$BITBUCKET_API_TOKEN" \
  "https://api.bitbucket.org/2.0/workspaces?pagelen=5")

HTTP_CODE=$(echo "$RESPONSE" | tail -n 1)
BODY=$(echo "$RESPONSE" | sed '$d')

echo "HTTP Status: $HTTP_CODE"
echo ""

if [ "$HTTP_CODE" = "200" ]; then
    echo "✅ Workspaces retrieved successfully!"
    echo ""
    echo "Workspaces:"
    echo "$BODY" | jq '.values[] | {slug: .slug, name: .name, type: .type}'
    echo ""
else
    echo "❌ Failed to retrieve workspaces"
    echo "Response: $BODY"
fi

# Test 3: List repositories in gohcl workspace
echo "Test 3: Listing repositories in 'gohcl' workspace..."
echo "URL: https://api.bitbucket.org/2.0/repositories/gohcl"
echo ""

RESPONSE=$(curl -s -w "\n%{http_code}" \
  -u "$BITBUCKET_USERNAME:$BITBUCKET_API_TOKEN" \
  "https://api.bitbucket.org/2.0/repositories/gohcl?pagelen=10")

HTTP_CODE=$(echo "$RESPONSE" | tail -n 1)
BODY=$(echo "$RESPONSE" | sed '$d')

echo "HTTP Status: $HTTP_CODE"
echo ""

if [ "$HTTP_CODE" = "200" ]; then
    echo "✅ Repositories retrieved successfully!"
    echo ""
    echo "Repositories:"
    echo "$BODY" | jq '.values[] | {name: .name, slug: .slug, is_private: .is_private}'
    echo ""
else
    echo "❌ Failed to retrieve repositories"
    echo "Response: $BODY"
fi

# Test 4: Get bitbucket-mcp repository details
echo "Test 4: Getting 'bitbucket-mcp' repository details..."
echo "URL: https://api.bitbucket.org/2.0/repositories/gohcl/bitbucket-mcp"
echo ""

RESPONSE=$(curl -s -w "\n%{http_code}" \
  -u "$BITBUCKET_USERNAME:$BITBUCKET_API_TOKEN" \
  "https://api.bitbucket.org/2.0/repositories/gohcl/bitbucket-mcp")

HTTP_CODE=$(echo "$RESPONSE" | tail -n 1)
BODY=$(echo "$RESPONSE" | sed '$d')

echo "HTTP Status: $HTTP_CODE"
echo ""

if [ "$HTTP_CODE" = "200" ]; then
    echo "✅ Repository details retrieved successfully!"
    echo ""
    echo "Repository information:"
    echo "$BODY" | jq '{name: .name, slug: .slug, is_private: .is_private, description: .description, updated_on: .updated_on}'
    echo ""
else
    echo "❌ Failed to retrieve repository details"
    echo "Response: $BODY"
fi

echo "=================================="
echo "✅ All authentication tests completed!"
