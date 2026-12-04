import * as yup from 'yup';

import { toTrustedVideoEmbedUrl } from '@/lib/releaseVideo';

export const RELEASE_VIDEO_SOURCES = ['none', 'url', 'embed', 'upload'] as const;
export type ReleaseVideoSource = (typeof RELEASE_VIDEO_SOURCES)[number];

const nullableUrl = yup
  .string()
  .trim()
  .transform((value) => (value === '' ? null : value))
  .nullable()
  .url('Enter a valid public URL');

export const toReleaseFeatureSlug = (value: string): string =>
  value
    .trim()
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const releaseUpdateItemSchema = yup.object({
  id: yup.string().optional(),
  title: yup.string().trim().required('Title is required').max(200),
  summary: yup.string().trim().required('Description is required').max(5000),
  category: yup
    .mixed<'New Feature' | 'Enhancement' | 'Bug Fix' | 'Important Update'>()
    .oneOf(['New Feature', 'Enhancement', 'Bug Fix', 'Important Update'])
    .required('Category is required'),
  module: yup.string().trim().nullable().max(120),
  videoSource: yup
    .mixed<ReleaseVideoSource>()
    .oneOf([...RELEASE_VIDEO_SOURCES])
    .required(),
  videoUrl: yup
    .string()
    .trim()
    .when('videoSource', {
      is: 'url',
      then: (schema) =>
        schema
          .required('Public video URL is required')
          .url('Enter a valid public URL')
          .max(2000),
      otherwise: (schema) =>
        schema
          .transform((value) => (value === '' ? null : value))
          .nullable()
          .max(2000)
    }),
  embedCode: yup
    .string()
    .trim()
    .when('videoSource', {
      is: 'embed',
      then: (schema) =>
        schema
          .required('Embed code is required')
          .max(5000)
          .test(
            'trusted-video-embed',
            'Enter a trusted embed URL or iframe code',
            (value) => Boolean(value && toTrustedVideoEmbedUrl(value))
          ),
      otherwise: (schema) => schema.max(5000).nullable()
    }),
  docsUrl: nullableUrl.max(2000)
});

export const ReleaseUpdateSchema = yup.object({
  version: yup
    .string()
    .trim()
    .required('Version is required')
    .matches(
      /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/,
      'Use semantic version format, for example 1.2.0'
    ),
  title: yup.string().trim().nullable().max(200),
  releasedAt: yup.string().required('Release date is required'),
  targetAllUsers: yup.boolean().required(),
  roleIds: yup
    .array()
    .of(yup.string().uuid().required())
    .required()
    .when('targetAllUsers', {
      is: false,
      then: (schema) => schema.min(1, 'Select at least one role'),
      otherwise: (schema) => schema
    }),
  updates: yup
    .array()
    .of(releaseUpdateItemSchema)
    .min(1, 'Add at least one update')
    .required()
    .test(
      'unique-feature-slugs',
      'Update titles must be unique',
      function (updates) {
        if (!updates) return true;
        const seen = new Set<string>();
        for (let index = 0; index < updates.length; index += 1) {
          const slug = toReleaseFeatureSlug(updates[index]?.title ?? '');
          if (slug && seen.has(slug)) {
            return this.createError({
              path: `${this.path}[${index}].title`,
              message: 'Use a unique update title'
            });
          }
          if (slug) seen.add(slug);
        }
        return true;
      }
    )
});

export type ReleaseUpdateSchemaType = yup.InferType<typeof ReleaseUpdateSchema>;
