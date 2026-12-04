import { useTranslation } from 'react-i18next';

const HelpChatTypingIndicator = () => {
  const { t } = useTranslation('helpChat');

  return (
    <div
      className="flex justify-start"
      aria-live="polite"
      aria-label={t('typingAriaLabel')}
    >
      <div className="max-w-[85%] rounded-2xl rounded-bl-md bg-surface-secondary px-4 py-3">
        <div className="help-chat-typing-dots flex items-center gap-1.5 py-0.5">
          <span className="help-chat-typing-dot" />
          <span className="help-chat-typing-dot" />
          <span className="help-chat-typing-dot" />
        </div>
      </div>
    </div>
  );
};

export default HelpChatTypingIndicator;
