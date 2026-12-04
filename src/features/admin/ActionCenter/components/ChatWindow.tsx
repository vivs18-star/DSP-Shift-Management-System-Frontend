import React, { useState, useRef, useEffect } from 'react';

import { showToast } from '@helper/index';
import Icon from '@lib/Common/Icon';
import { useTranslation } from 'react-i18next';

import { ChatThreadResponse, chatApi } from '@/api/chat';
import { formatTime12Hour } from '@/helper/dateUtils';
import Button from '@/lib/Common/Button';
import Modal from '@/lib/Common/Modal';

import { parseChatSendErrorMessage } from '../utils/chatAttachmentRules';

interface ChatWindowProps {
  isOpen: boolean;
  onClose: () => void;
  chat: ChatThreadResponse | null;
}

const ChatWindow: React.FC<ChatWindowProps> = ({ isOpen, onClose, chat }) => {
  const { t } = useTranslation('actionCenter');
  const [message, setMessage] = useState('');
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [messages, setMessages] = useState<
    Array<{
      id: string;
      text: string;
      sender: 'me' | 'other';
      timestamp: string;
      attachment?: {
        id: string;
        filename: string;
        originalName: string;
        url: string;
      };
    }>
  >([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = async () => {
    const hasMessage = message.trim();
    const hasAttachment = attachmentFile;

    if (!hasMessage && !hasAttachment) return;

    try {
      let attachmentData = null;

      // Upload attachment if present
      if (attachmentFile) {
        setIsUploading(true);
        attachmentData = await chatApi.uploadAttachment(attachmentFile);
      }

      // Send message (text-only, attachment-only, or both)
      const messageData = {
        threadId: chat!.id,
        ...(hasMessage && { message: message.trim() }),
        ...(attachmentData && {
          attachmentId: attachmentData.id,
          attachmentFilename: attachmentData.filename,
          attachmentOriginalName: attachmentData.originalName,
          attachmentUrl: attachmentData.url
        })
      };

      const response = await chatApi.sendMessage(messageData);

      const newMessage = {
        id: response.id,
        text: response.text,
        sender: 'me' as const,
        timestamp: formatTime12Hour(new Date().toISOString()),
        ...(attachmentData && {
          attachment: {
            id: attachmentData.id,
            filename: attachmentData.filename,
            originalName: attachmentData.originalName,
            url: attachmentData.url
          }
        })
      };

      setMessages([...messages, newMessage]);
      setMessage('');
      setAttachmentFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (error) {
      showToast(parseChatSendErrorMessage(error), 'ERROR');
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setAttachmentFile(file);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const removeAttachment = () => {
    setAttachmentFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  if (!chat) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} width="lg">
      <div className="flex flex-col h-[600px] bg-card rounded-lg">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
              <Icon
                name="users"
                className="w-5 h-5 text-blue-600 dark:text-blue-400"
              />
            </div>
            <div>
              <h3 className="font-semibold text-foreground">
                {t('chat.chatWithUser')}
              </h3>
              <p className="text-sm text-muted-foreground">
                {t('chat.activeNow')}
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            onClick={onClose}
            className="p-2 hover:bg-muted rounded-lg"
          >
            <Icon name="close" className="w-5 h-5 text-muted-foreground" />
          </Button>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 ? (
            <div className="text-center text-muted-foreground mt-8">
              <Icon
                name="notification"
                className="w-12 h-12 text-muted-foreground/50 mx-auto mb-4"
              />
              <p>{t('chat.startConversationEmpty')}</p>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.sender === 'me' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`w-fit max-w-xs px-4 py-2 rounded-lg ${
                    msg.sender === 'me'
                      ? 'bg-blue-600 text-white'
                      : 'bg-muted text-foreground'
                  }`}
                >
                  {msg.text?.trim() && (
                    <p className="text-sm break-words whitespace-pre-wrap">
                      {msg.text.trim()}
                    </p>
                  )}
                  {msg.attachment && (
                    <div className="mt-2">
                      <a
                        href={msg.attachment.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`text-sm underline flex items-center gap-2 ${
                          msg.sender === 'me'
                            ? 'text-blue-100 hover:text-white'
                            : 'text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:text-blue-300'
                        }`}
                      >
                        <Icon name="upload" className="w-4 h-4" />
                        {msg.attachment.originalName}
                      </a>
                    </div>
                  )}
                  <p
                    className={`text-xs mt-1 ${
                      msg.sender === 'me'
                        ? 'text-blue-100'
                        : 'text-muted-foreground'
                    }`}
                  >
                    {msg.timestamp}
                  </p>
                </div>
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Message Input */}
        <div className="p-4 border-t border-border">
          {attachmentFile && (
            <div className="mb-2 p-2 bg-muted/50 rounded-lg flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Icon name="upload" className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm text-foreground">
                  {attachmentFile.name}
                </span>
              </div>
              <Button
                variant="outline"
                onClick={removeAttachment}
                className="p-1 hover:bg-muted"
              >
                <Icon name="close" className="w-4 h-4 text-muted-foreground" />
              </Button>
            </div>
          )}
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder={t('chat.typeMessagePlaceholder')}
                className="w-full px-3 py-2 border border-border bg-input-background text-foreground placeholder:text-muted-foreground rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-border"
                rows={1}
                style={{ minHeight: '40px', maxHeight: '120px' }}
              />
            </div>
            <input
              ref={fileInputRef}
              type="file"
              onChange={handleFileSelect}
              className="hidden"
              accept="*"
            />
            <Button
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-2 border border-border rounded-lg hover:bg-muted/50"
            >
              <Icon name="upload" className="w-4 h-4 text-muted-foreground" />
            </Button>
            <Button
              variant="filled"
              onClick={handleSendMessage}
              isDisabled={(!message.trim() && !attachmentFile) || isUploading}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isUploading ? (
                <div className="w-4 h-4 border-2 border-blue-600 border-b-transparent rounded-full animate-spin" />
              ) : (
                <Icon name="workflow" className="w-4 h-4" />
              )}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default ChatWindow;
