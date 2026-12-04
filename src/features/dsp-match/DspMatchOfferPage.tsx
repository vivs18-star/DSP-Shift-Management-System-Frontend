import { useEffect, useState } from 'react';

import { careAvailabilityKeys } from '@api/common/careAvailability.queryKey';
import { dspMatchOfferRepository } from '@api/repositories/dspMatchOffer';
import Button from '@lib/Common/Button';
import Icon from '@lib/Common/Icon';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';

type Status = 'loading' | 'ready' | 'done' | 'error';
type Outcome = 'accepted' | 'snoozed' | null;

const DspMatchOfferPage = () => {
  const { token } = useParams<{ token: string }>();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<Status>('loading');
  const [matchCount, setMatchCount] = useState<number | null>(null);
  const [message, setMessage] = useState('Checking this offer…');
  const [outcome, setOutcome] = useState<Outcome>(null);

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('This offer link is not valid.');
      return;
    }

    const run = async () => {
      try {
        const peek = await dspMatchOfferRepository.peek(token);
        const count = peek.data?.matchCount;
        setMatchCount(typeof count === 'number' ? count : null);
        setStatus('ready');
        setMessage('');
      } catch {
        setStatus('error');
        setMessage('This offer link is not valid or has already been used.');
      }
    };

    void run();
  }, [token]);

  const submit = async (choice: 'yes' | 'no') => {
    if (!token) return;
    setStatus('loading');
    try {
      const result = await dspMatchOfferRepository.respond(token, choice);
      const accepted = Boolean(result.data?.accepted);
      if (accepted) {
        // The API flipped acceptingNewClients; drop cached profiles so the
        // profile toggle (self or admin view) shows the new value.
        void queryClient.invalidateQueries({
          queryKey: careAvailabilityKeys.all()
        });
      }
      setOutcome(accepted ? 'accepted' : 'snoozed');
      setStatus('done');
      setMessage(
        accepted
          ? 'Thanks for confirming. Your profile is now set to accept new clients, so care coordinators can match you when opportunities come up.'
          : 'Thanks for letting us know. We will pause these match alerts for 3 months. You can turn Accepting new clients on anytime in your profile.'
      );
    } catch {
      setStatus('error');
      setOutcome(null);
      setMessage('This offer link is not valid or has already been used.');
    }
  };

  const isAccepted = outcome === 'accepted';
  const isSnoozed = outcome === 'snoozed';

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-muted/30">
      <div className="w-full max-w-md rounded-xl border border-border bg-card shadow-sm overflow-hidden">
        {status === 'done' ? (
          <div
            className={`px-6 py-5 flex items-center gap-3 ${
              isAccepted ? 'bg-emerald-50' : 'bg-slate-50'
            }`}
          >
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                isAccepted
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-slate-200 text-slate-700'
              }`}
            >
              <Icon
                name={isAccepted ? 'circlecheckmark' : 'check'}
                className="h-6 w-6"
              />
            </div>
            <div>
              <p className="text-base font-semibold text-foreground">
                {isAccepted
                  ? 'You are now accepting new clients'
                  : 'Alerts paused for 3 months'}
              </p>
              {matchCount != null ? (
                <p className="text-xs text-muted-foreground mt-0.5">
                  Based on {matchCount} potential{' '}
                  {matchCount === 1 ? 'match' : 'matches'} yesterday
                </p>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="px-6 pt-6">
            <h1 className="text-xl font-semibold text-foreground">
              New client matches
            </h1>
          </div>
        )}

        <div className="px-6 py-6 flex flex-col gap-4">
          {status === 'ready' && matchCount != null ? (
            <p className="text-sm text-muted-foreground leading-relaxed">
              You had {matchCount} potential{' '}
              {matchCount === 1 ? 'match' : 'matches'} yesterday. Would you like
              to take on new clients?
            </p>
          ) : null}

          {status === 'done' ? (
            <p className="text-sm text-muted-foreground leading-relaxed">
              {message}
            </p>
          ) : null}

          {status === 'loading' || status === 'error' ? (
            <p
              className={`text-sm leading-relaxed ${
                status === 'error'
                  ? 'text-destructive'
                  : 'text-muted-foreground'
              }`}
            >
              {message}
            </p>
          ) : null}

          {status === 'ready' ? (
            <div className="flex gap-3 pt-1">
              <Button
                variant="filled"
                title="Yes"
                onClick={() => {
                  void submit('yes');
                }}
              />
              <Button
                variant="outline"
                title="No"
                onClick={() => {
                  void submit('no');
                }}
              />
            </div>
          ) : null}

          {status === 'done' && isSnoozed ? (
            <p className="text-xs text-muted-foreground border-t border-border pt-4">
              No further action needed.
            </p>
          ) : null}

          {status === 'done' && isAccepted ? (
            <p className="text-xs text-muted-foreground border-t border-border pt-4">
              You can change this setting anytime in your profile.
            </p>
          ) : null}

          {status === 'done' || status === 'error' ? (
            <Link
              to="/"
              className="text-sm font-medium text-primary hover:underline"
            >
              Go to the app
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default DspMatchOfferPage;
