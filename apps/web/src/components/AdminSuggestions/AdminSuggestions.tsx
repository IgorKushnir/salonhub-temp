'use client';

import { type AdminSuggestion, localizeName, type SuggestionDecisionInput } from '@salonhub/shared';
import { ApiError } from '@salonhub/shared/api';
import { Button, Notice, Typography } from '@salonhub/shared/components';
import {
  useAdminSuggestionsQuery,
  useDecideSuggestionMutation,
} from '@salonhub/shared/queries/admin';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { LoadFailed } from '@/components/LoadFailed';
import { MoreButton } from '@/components/Visits/MoreButton';
import { useErrorMessage } from '@/lib/form-errors';
import { useInstantText } from '@/lib/instant-text';
import { AddDialog, RejectDialog, UseExistingDialog } from './dialogs';

const DIALOGS = {
  add: AddDialog,
  use_existing: UseExistingDialog,
  reject: RejectDialog,
};
const ANSWERS = ['add', 'use_existing', 'reject'] as const;
type Answer = (typeof ANSWERS)[number];

/** Somebody else was faster, or the business was deleted: there is nothing left to answer. */
const isGone = (error: unknown) =>
  error instanceof ApiError && (error.code === 'SUGGESTION_DECIDED' || error.status === 404);

/** Suggestions for the catalog that wait for an answer, the oldest first. */
export function AdminSuggestions() {
  const t = useTranslations('admin_suggestions');
  const tAdmin = useTranslations('admin');
  const list = useAdminSuggestionsQuery();
  const decide = useDecideSuggestionMutation();
  const errorMessage = useErrorMessage();
  const [opened, setOpened] = useState<{ suggestion: AdminSuggestion; answer: Answer } | null>(
    null,
  );
  const [answered, setAnswered] = useState<string | null>(null);

  if (!list.data) {
    return list.isError ? <LoadFailed onRetry={() => void list.refetch()} /> : null;
  }
  const { pages } = list.data;
  const suggestions = pages.flatMap((page) => page.items);
  const open = (suggestion: AdminSuggestion, answer: Answer) => {
    decide.reset();
    setAnswered(null);
    setOpened({ suggestion, answer });
  };
  const send = ({ id, name }: AdminSuggestion, decision: SuggestionDecisionInput) =>
    decide.mutate(
      { id, decision },
      {
        onSuccess: () => {
          setAnswered(name);
          setOpened(null);
        },
        onError: (error) => {
          if (isGone(error)) setOpened(null);
        },
      },
    );
  const Dialog = opened && DIALOGS[opened.answer];

  return (
    <div className="flex flex-col gap-4">
      {answered ? <Notice tone="success">{t('answered', { name: answered })}</Notice> : null}
      {isGone(decide.error) ? <Notice tone="error">{errorMessage(decide.error)}</Notice> : null}
      {suggestions.length ? (
        <>
          <Typography color="secondary" className="text-center">
            {tAdmin('total', { total: pages.at(-1)!.total })}
          </Typography>
          <ul className="m-0 flex list-none flex-col gap-4 p-0">
            {suggestions.map((suggestion) => (
              <Row
                key={suggestion.id}
                suggestion={suggestion}
                onAnswer={(answer) => open(suggestion, answer)}
              />
            ))}
          </ul>
          <MoreButton list={list} />
        </>
      ) : (
        <Notice>{t('empty')}</Notice>
      )}
      {Dialog ? (
        <Dialog
          suggestion={opened.suggestion}
          error={decide.error}
          pending={decide.isPending}
          onClose={() => setOpened(null)}
          onSend={(decision) => send(opened.suggestion, decision)}
        />
      ) : null}
    </div>
  );
}

function Row({
  suggestion,
  onAnswer,
}: {
  suggestion: AdminSuggestion;
  onAnswer: (answer: Answer) => void;
}) {
  const t = useTranslations('admin_suggestions');
  const tSuggestions = useTranslations('suggestions');
  const locale = useLocale();
  const instant = useInstantText();
  const { kind, name, category, nearest_category, comment, created_at, business } = suggestion;
  return (
    <li className="flex min-w-0 flex-col gap-2 rounded-xl border border-border p-6 break-words">
      <Typography variant="title-m" as="h2">
        {name}
      </Typography>
      <p className="m-0">
        {category
          ? tSuggestions('group_in', { category: localizeName(category.name, locale) })
          : tSuggestions(`kind.${kind}`)}
      </p>
      {nearest_category ? (
        <p className="m-0">
          {t('nearest_category', { category: localizeName(nearest_category.name, locale) })}
        </p>
      ) : null}
      {comment ? <p className="m-0 whitespace-pre-line">{t('comment', { comment })}</p> : null}
      <p className="m-0 text-sm text-text-secondary">
        {t('from', { business: business.name, date: instant(created_at) })}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {ANSWERS.map((answer) => (
          <Button
            key={answer}
            variant={answer === 'reject' ? 'destructive-outline' : 'primary-outline'}
            onClick={() => onAnswer(answer)}
          >
            {t(answer)}
          </Button>
        ))}
      </div>
    </li>
  );
}
