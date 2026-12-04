import { useState } from 'react';

import {
  usePublicFormContext,
  useSubmitApplication
} from '@api/dspApplication';
import { buildCareAvailabilityPayload } from '@features/care-availability/buildCareAvailabilityPayload';
import CareAvailabilityFields, {
  EMPTY_VALUES,
  type InitialState,
  buildCareOptionsFromRaw
} from '@features/care-availability/CareAvailabilityFields';
import InputField from '@lib/Common/Input';
import SectionLoader from '@lib/Common/Loader/Spinner';
import TextArea from '@lib/Common/Textarea';
import { useParams } from 'react-router-dom';

import type { SubmitApplicationPayload } from '@api/repositories/dspApplication';
import type { CareAvailabilityFormState } from '@features/care-availability/careAvailabilityTypes';

const ACKNOWLEDGMENT_TEXT = `By typing your name below, you acknowledge that the information provided is true and correct to the best of your knowledge.

You understand that the information you have provided will be shared with individuals and their representatives to support a successful match.

You acknowledge that it is your responsibility to notify Rever Grand of any changes to your availability.

You further understand that it is your responsibility to respond to a Rever Grand staff member within 48 hours of any contact.`;

const PublicApplicationPage = () => {
  const { token } = useParams<{ token: string }>();
  const { data, isLoading, isError } = usePublicFormContext(token ?? '');
  const submitMutation = useSubmitApplication(token ?? '');

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [addressLine1, setAddressLine1] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [zip, setZip] = useState('');
  const [county, setCounty] = useState('');
  const [otherNurseSkills, setOtherNurseSkills] = useState('');
  const [otherUnwillingTasks, setOtherUnwillingTasks] = useState('');
  const [signatureName, setSignatureName] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [validationErrors, setValidationErrors] = useState<
    Record<string, string>
  >({});

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <SectionLoader />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="max-w-md p-8 bg-white rounded-lg shadow-md text-center">
          <h1 className="text-xl font-bold text-gray-900 mb-2">
            Form Not Available
          </h1>
          <p className="text-gray-600">
            This application link is inactive or invalid. Please contact Rever
            Grand for assistance.
          </p>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="max-w-md p-8 bg-white rounded-lg shadow-md text-center">
          <div className="w-16 h-16 mx-auto mb-4 bg-green-100 rounded-full flex items-center justify-center">
            <svg
              className="w-8 h-8 text-green-600"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>
          <h1 className="text-xl font-bold text-gray-900 mb-2">Thank You!</h1>
          <p className="text-gray-600">
            Your DSP Availability & Skill Set form has been submitted
            successfully. We will review your information and be in touch.
          </p>
        </div>
      </div>
    );
  }

  const staticOptions = buildCareOptionsFromRaw(data.options);
  const initial: InitialState = { values: EMPTY_VALUES, known: [] };

  const validate = (): Record<string, string> => {
    const errors: Record<string, string> = {};
    if (!firstName.trim()) errors.firstName = 'First name is required';
    if (!lastName.trim()) errors.lastName = 'Last name is required';
    if (!email.trim()) errors.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      errors.email = 'Enter a valid email address';
    if (!phone.trim()) errors.phone = 'Phone is required';
    if (!signatureName.trim()) errors.signatureName = 'Signature is required';
    return errors;
  };

  const handleSubmit = async (careForm: CareAvailabilityFormState) => {
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setValidationErrors(errs);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setValidationErrors({});

    const carePayload = buildCareAvailabilityPayload(careForm);
    const payload: SubmitApplicationPayload = {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      addressLine1: addressLine1.trim() || undefined,
      city: city.trim() || undefined,
      state: state.trim() || undefined,
      zip: zip.trim() || undefined,
      county: county.trim() || undefined,
      emergencyShiftCoverage: carePayload.emergencyShiftCoverage,
      ableToTransport: carePayload.ableToTransport,
      hasOwnVehicle: carePayload.hasOwnVehicle,
      medicationManagement: carePayload.medicationManagement,
      medicalEquipment: carePayload.medicalEquipment,
      pbspSupport: carePayload.pbspSupport,
      oisCertification: carePayload.oisCertification,
      aboutMe: carePayload.aboutMe ?? undefined,
      otherNurseSkills: otherNurseSkills.trim() || undefined,
      otherUnwillingTasks: otherUnwillingTasks.trim() || undefined,
      signatureName: signatureName.trim(),
      selections: carePayload.selections,
      website: ''
    };

    try {
      await submitMutation.mutateAsync(payload);
      setSubmitted(true);
    } catch {
      // Error toast or inline error
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-t-lg shadow-sm border border-gray-200 p-6 text-center">
          <h1 className="text-2xl font-bold text-gray-900">
            DSP Availability & Skill Set
          </h1>
          <p className="text-sm text-gray-500 mt-1">{data.orgName}</p>
          <p className="text-xs text-gray-400 mt-2">
            *All fields must be completed, so we may best match you with an
            individual*
          </p>
        </div>

        {/* Form body */}
        <div className="bg-white shadow-sm border-x border-b border-gray-200 p-6 space-y-6">
          {/* Your Name */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-gray-900 border-b pb-2">
              Your Name
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <InputField
                  type="text"
                  label="First Name"
                  placeholder="First name"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  maxLength={100}
                />
                {validationErrors.firstName && (
                  <p className="text-xs text-red-500 mt-1">
                    {validationErrors.firstName}
                  </p>
                )}
              </div>
              <div>
                <InputField
                  type="text"
                  label="Last Name"
                  placeholder="Last name"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  maxLength={100}
                />
                {validationErrors.lastName && (
                  <p className="text-xs text-red-500 mt-1">
                    {validationErrors.lastName}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Current Address */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-gray-900 border-b pb-2">
              Current Address
            </h3>
            <InputField
              type="text"
              label="Street Address"
              placeholder="123 Main St"
              value={addressLine1}
              onChange={(e) => setAddressLine1(e.target.value)}
              maxLength={255}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <InputField
                type="text"
                label="City"
                placeholder="City"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                maxLength={100}
              />
              <InputField
                type="text"
                label="State"
                placeholder="State"
                value={state}
                onChange={(e) => setState(e.target.value)}
                maxLength={50}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <InputField
                type="text"
                label="Zip Code"
                placeholder="Zip"
                value={zip}
                onChange={(e) => setZip(e.target.value)}
                maxLength={20}
              />
              <InputField
                type="text"
                label="County"
                placeholder="County"
                value={county}
                onChange={(e) => setCounty(e.target.value)}
                maxLength={100}
              />
            </div>
          </div>

          {/* Contact */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-gray-900 border-b pb-2">
              Contact Information
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <InputField
                  type="email"
                  label="Email"
                  placeholder="you@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  maxLength={150}
                />
                {validationErrors.email && (
                  <p className="text-xs text-red-500 mt-1">
                    {validationErrors.email}
                  </p>
                )}
              </div>
              <div>
                <InputField
                  type="tel"
                  label="Phone"
                  placeholder="+1 555-123-4567"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  maxLength={20}
                />
                {validationErrors.phone && (
                  <p className="text-xs text-red-500 mt-1">
                    {validationErrors.phone}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Care availability fields (Q1-15) */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-gray-900 border-b pb-2">
              Availability & Skills
            </h3>
            <CareAvailabilityFields
              initial={initial}
              staticOptions={staticOptions}
              hideAcceptingNewClients
              acceptingNewClients={false}
              onSave={handleSubmit}
              extraFields={
                <div className="flex flex-col gap-5 pt-4 border-t border-gray-200">
                  <TextArea
                    name="otherUnwillingTasks"
                    label="Are there any other skills/tasks you are unwilling to support?"
                    placeholder="Enter details..."
                    rows={3}
                    value={otherUnwillingTasks}
                    onChange={(e) => setOtherUnwillingTasks(e.target.value)}
                  />
                  <TextArea
                    name="otherNurseSkills"
                    label="Are there any other Nurse Delegated skills you have supported?"
                    placeholder="Enter details..."
                    rows={3}
                    value={otherNurseSkills}
                    onChange={(e) => setOtherNurseSkills(e.target.value)}
                  />

                  {/* Acknowledgment */}
                  <div className="p-4 bg-gray-50 border border-gray-200 rounded-lg">
                    <p className="text-sm text-gray-700 whitespace-pre-line">
                      {ACKNOWLEDGMENT_TEXT}
                    </p>
                  </div>

                  {/* Typed Signature */}
                  <div>
                    <InputField
                      type="text"
                      label="Type your full name as your signature"
                      placeholder="Full Name"
                      value={signatureName}
                      onChange={(e) => setSignatureName(e.target.value)}
                      maxLength={200}
                    />
                    {validationErrors.signatureName && (
                      <p className="text-xs text-red-500 mt-1">
                        {validationErrors.signatureName}
                      </p>
                    )}
                    <p className="text-xs text-gray-400 mt-1">
                      Date: {new Date().toLocaleDateString()}
                    </p>
                  </div>
                </div>
              }
              renderActions={({ handleSave }) => (
                <div className="pt-4 border-t border-gray-200">
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={submitMutation.isPending}
                    className="w-full py-3 px-6 rounded-lg font-semibold text-white bg-orange-500 hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {submitMutation.isPending
                      ? 'Submitting...'
                      : 'Submit Application'}
                  </button>
                  {submitMutation.isError && (
                    <p className="text-sm text-red-500 text-center mt-2">
                      Submission failed. Please try again.
                    </p>
                  )}
                </div>
              )}
            />
          </div>
        </div>

        {/* Footer */}
        <div className="bg-white rounded-b-lg shadow-sm border-x border-b border-gray-200 p-4 text-center text-xs text-gray-400">
          Information provided within this form can be updated at any time
          through a written request to{' '}
          <a
            href="mailto:hiring@rgoregon.com"
            className="text-orange-500 underline"
          >
            hiring@rgoregon.com
          </a>
          .
        </div>
      </div>

      {/* Honeypot */}
      <div aria-hidden="true" className="absolute -left-[9999px]">
        <input type="text" name="website" tabIndex={-1} autoComplete="off" />
      </div>
    </div>
  );
};

export default PublicApplicationPage;
