/**
 * Claude AI Integration for Svetlinki CRM
 *
 * Features:
 * - AI-powered chat assistance
 * - Text generation and analysis
 * - Content suggestions
 *
 * Setup required:
 * 1. Get API key from https://console.anthropic.com/
 * 2. Add VITE_ANTHROPIC_API_KEY to .env file
 *
 * ⚠️ SECURITY NOTE:
 * For production, consider calling Claude API from your backend (Firebase Functions)
 * instead of directly from the frontend to keep your API key secure.
 */

import Anthropic from '@anthropic-ai/sdk'

// Claude API configuration
const API_KEY = import.meta.env.VITE_ANTHROPIC_API_KEY || ''

// Initialize Anthropic client
let anthropicClient: Anthropic | null = null

/**
 * Initialize Claude AI client
 */
function getClient(): Anthropic | null {
  if (!API_KEY) {
    console.warn('⚠️ Claude API key not configured')
    return null
  }

  if (!anthropicClient) {
    anthropicClient = new Anthropic({
      apiKey: API_KEY,
    })
  }

  return anthropicClient
}

/**
 * Check if Claude AI is configured
 */
export function isClaudeConfigured(): boolean {
  return Boolean(API_KEY)
}

/**
 * Send a message to Claude AI
 */
export async function sendMessageToClaude(
  message: string,
  systemPrompt?: string,
  model: 'claude-3-5-sonnet-20241022' | 'claude-3-opus-20240229' | 'claude-3-sonnet-20240229' | 'claude-3-haiku-20240307' = 'claude-3-5-sonnet-20241022'
): Promise<string | null> {
  const client = getClient()
  if (!client) {
    console.error('❌ Claude AI is not configured')
    return null
  }

  try {
    const response = await client.messages.create({
      model,
      max_tokens: 1024,
      system: systemPrompt || 'You are a helpful assistant for a CRM system managing an educational center.',
      messages: [
        {
          role: 'user',
          content: message,
        },
      ],
    })

    // Extract text from response
    const textContent = response.content.find((block) => block.type === 'text')
    return textContent && 'text' in textContent ? textContent.text : null
  } catch (error) {
    console.error('❌ Failed to send message to Claude:', error)
    return null
  }
}

/**
 * Generate content suggestions (e.g., for emails, messages)
 */
export async function generateContentSuggestion(
  contentType: 'email' | 'message' | 'notification',
  context: string
): Promise<string | null> {
  const systemPrompt = `You are a helpful assistant for an educational center CRM. 
Generate professional, friendly content suggestions in Bulgarian language.`

  const prompt = `Generate a ${contentType} suggestion based on the following context:
${context}

Please provide a professional and friendly ${contentType} in Bulgarian.`

  return sendMessageToClaude(prompt, systemPrompt)
}

/**
 * Analyze text and provide insights
 */
export async function analyzeText(text: string, analysisType: 'summary' | 'sentiment' | 'key-points'): Promise<string | null> {
  const systemPrompt = 'You are a helpful assistant that analyzes text and provides insights.'

  let prompt = ''
  switch (analysisType) {
    case 'summary':
      prompt = `Please provide a brief summary of the following text:\n\n${text}`
      break
    case 'sentiment':
      prompt = `Analyze the sentiment of the following text and provide insights:\n\n${text}`
      break
    case 'key-points':
      prompt = `Extract the key points from the following text:\n\n${text}`
      break
  }

  return sendMessageToClaude(prompt, systemPrompt)
}

/**
 * Generate payment reminder message
 */
export async function generatePaymentReminder(
  studentName: string,
  amount: number,
  dueDate: string,
  parentName: string
): Promise<string | null> {
  const context = `Student: ${studentName}
Amount: ${amount} BGN
Due Date: ${dueDate}
Parent: ${parentName}`

  return generateContentSuggestion('email', `Generate a polite payment reminder for: ${context}`)
}

/**
 * Generate welcome message for new parent
 */
export async function generateWelcomeMessage(parentName: string, studentName: string): Promise<string | null> {
  const context = `Welcome a new parent (${parentName}) whose child (${studentName}) has just enrolled.`

  return generateContentSuggestion('message', context)
}

/**
 * Chat with Claude (for general AI assistance)
 */
export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export async function chatWithClaude(
  messages: ChatMessage[],
  systemPrompt?: string
): Promise<string | null> {
  const client = getClient()
  if (!client) {
    console.error('❌ Claude AI is not configured')
    return null
  }

  try {
    const formattedMessages = messages.map((msg) => ({
      role: msg.role === 'user' ? 'user' : 'assistant',
      content: msg.content,
    })) as Anthropic.MessageParam[]

    const response = await client.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 1024,
      system: systemPrompt || 'You are a helpful assistant for a CRM system managing an educational center.',
      messages: formattedMessages,
    })

    const textContent = response.content.find((block) => block.type === 'text')
    return textContent && 'text' in textContent ? textContent.text : null
  } catch (error) {
    console.error('❌ Failed to chat with Claude:', error)
    return null
  }
}
