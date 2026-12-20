import { View } from 'react-native';

import { Text } from '@/components/text';
import type { Counselor, CounselorType } from '@/lib/api';

import { Field, Segmented, Toggle } from './ui';

export type CounselorFormValues = {
  type: CounselorType;
  institution: string;
  city: string;
  bio: string;
  qualifications: string;
  experience_years: string;
  languages: string;
  address: string;
  offers_online: boolean;
  offers_offline: boolean;
};

export const emptyCounselorForm: CounselorFormValues = {
  type: 'campus',
  institution: '',
  city: '',
  bio: '',
  qualifications: '',
  experience_years: '',
  languages: '',
  address: '',
  offers_online: true,
  offers_offline: false,
};

export function counselorFormFrom(c: Counselor): CounselorFormValues {
  return {
    type: c.type,
    institution: c.institution ?? '',
    city: c.city,
    bio: c.bio,
    qualifications: c.qualifications ?? '',
    experience_years: c.experience_years ? String(c.experience_years) : '',
    languages: c.languages ?? '',
    address: c.address ?? '',
    offers_online: c.offers_online,
    offers_offline: c.offers_offline,
  };
}

// Returns an error message, or null if the form is valid.
export function validateCounselorForm(v: CounselorFormValues) {
  if (v.type === 'campus' && !v.institution.trim()) return 'Enter the campus you work at.';
  if (!v.city.trim()) return 'Enter the city you are based in.';
  if (!v.bio.trim()) return 'Write a short bio so students know who you are.';
  if (!v.offers_online && !v.offers_offline) return 'Offer at least one session type.';
  if (v.experience_years && !/^\d{1,2}$/.test(v.experience_years.trim()))
    return 'Experience should be a number of years.';
  return null;
}

export function counselorPayload(v: CounselorFormValues) {
  const orNull = (s: string) => (s.trim() ? s.trim() : null);
  return {
    type: v.type,
    institution: v.type === 'campus' ? v.institution.trim() : null,
    city: v.city.trim(),
    bio: v.bio.trim(),
    qualifications: orNull(v.qualifications),
    experience_years: v.experience_years.trim() ? Number(v.experience_years) : null,
    languages: orNull(v.languages),
    address: orNull(v.address),
    offers_online: v.offers_online,
    offers_offline: v.offers_offline,
  };
}

export function CounselorForm({
  value,
  onChange,
}: {
  value: CounselorFormValues;
  onChange: (value: CounselorFormValues) => void;
}) {
  const set = <K extends keyof CounselorFormValues>(key: K, v: CounselorFormValues[K]) =>
    onChange({ ...value, [key]: v });

  return (
    <View>
      <Text className="mb-1.5 text-sm font-brand-medium text-sage-950">Where do you practise?</Text>
      <View className="mb-4">
        <Segmented
          value={value.type}
          onChange={(t) => set('type', t)}
          options={[
            { value: 'campus', label: 'On a campus' },
            { value: 'external', label: 'Outside campus' },
          ]}
        />
      </View>

      {value.type === 'campus' ? (
        <Field
          label="Campus / institution"
          placeholder="e.g. IIT Bombay"
          value={value.institution}
          onChangeText={(t) => set('institution', t)}
          hint="Students from this institution will see you under On campus."
        />
      ) : null}

      <Field
        label="City"
        placeholder="e.g. Pune, Maharashtra"
        value={value.city}
        onChangeText={(t) => set('city', t)}
      />
      <Field
        label="About you"
        placeholder="A few lines about your approach and what you help with"
        value={value.bio}
        onChangeText={(t) => set('bio', t)}
        multiline
        maxLength={600}
      />
      <Field
        label="Qualifications"
        placeholder="e.g. M.Phil Clinical Psychology, RCI registered"
        value={value.qualifications}
        onChangeText={(t) => set('qualifications', t)}
      />
      <View className="flex-row">
        <Field
          className="mr-3 w-32"
          label="Experience (yrs)"
          placeholder="5"
          keyboardType="number-pad"
          value={value.experience_years}
          onChangeText={(t) => set('experience_years', t)}
        />
        <Field
          className="flex-1"
          label="Languages"
          placeholder="English, Hindi"
          value={value.languages}
          onChangeText={(t) => set('languages', t)}
        />
      </View>

      <Text className="mb-1.5 text-sm font-brand-medium text-sage-950">Sessions you offer</Text>
      <Toggle
        label="Online"
        description="Video or phone call"
        value={value.offers_online}
        onChange={(v) => set('offers_online', v)}
      />
      <Toggle
        label="In person"
        description="At your office or campus"
        value={value.offers_offline}
        onChange={(v) => set('offers_offline', v)}
      />
      <View className="h-2" />

      {value.offers_offline ? (
        <Field
          label="Session address"
          placeholder="Where students should come for in-person sessions"
          value={value.address}
          onChangeText={(t) => set('address', t)}
        />
      ) : null}
    </View>
  );
}
