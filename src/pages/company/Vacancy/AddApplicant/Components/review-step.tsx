import React, { useMemo } from 'react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardFooter
} from '@/components/ui/card';
import {
  createGridColumnHelper,
  DataGrid
} from '@/components/shared/data-grid';
import moment from '@/lib/moment-setup';
import {
  User,
  Phone,
  FileText,
  Briefcase,
  Accessibility,
  FileCheck, // New icon for documents
  ExternalLink,
  type LucideIcon
} from 'lucide-react';

interface ReviewStepProps {
  formData: any;
  onSubmit: () => void;
  onBack: () => void;
}

// ✅ New Helper to render file links
const FileLink = ({ url }: { url?: string }) => {
  if (!url) return <span className="italic text-gray-300">Not uploaded</span>;

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 text-blue-600 transition-colors hover:text-blue-800 hover:underline"
    >
      <FileText className="h-4 w-4" />
      <span>View File</span>
      <ExternalLink className="h-3 w-3 opacity-50" />
    </a>
  );
};

type ReviewRow =
  | { kind: 'section'; icon: LucideIcon; title: string }
  | { kind: 'field'; label: string; value: React.ReactNode }
  | { kind: 'note'; text: string };

const section = (icon: LucideIcon, title: string): ReviewRow => ({
  kind: 'section',
  icon,
  title
});

const field = (label: string, value: React.ReactNode): ReviewRow => ({
  kind: 'field',
  label,
  value
});

// Left out of the review when there is no value
const optionalField = (label: string, value: React.ReactNode) =>
  value ? [field(label, value)] : [];

const fileField = (label: string, url?: string) =>
  url ? [field(label, <FileLink url={url} />)] : [];

const formatDate = (date: string | undefined, format = 'DD MMM YYYY') =>
  date ? moment(date).format(format) : null;

const yesWithDetails = (isYes: boolean, details?: string) =>
  isYes ? (
    <span className="inline-flex items-center gap-2 font-semibold">
      Yes
      <span className="text-xs font-normal text-gray-400">|</span>
      <span className="font-normal text-gray-700">{details}</span>
    </span>
  ) : (
    'No'
  );

const buildRows = (formData: any): ReviewRow[] => {
  const {
    personalDetails = {},
    contact = {},
    demography = {},
    documents = {}
  } = formData || {};

  return [
    section(User, 'Personal Details'),
    field('Title', personalDetails.title),
    field('First Name', personalDetails.firstName),
    field('Initial', personalDetails.initial),
    field('Last Name', personalDetails.lastName),
    field(
      'Date of Birth',
      formatDate(personalDetails.dateOfBirth, 'DD MMMM YYYY')
    ),
    field('Gender', demography.gender),
    field('Marital Status', demography.maritalStatus),
    field('Ethnic Origin', demography.ethnicOrigin),

    section(Phone, 'Contact Information'),
    field('Email Address', contact.email),
    field('Mobile Phone', contact.mobilePhone),
    field('Home Phone', contact.homePhone),
    field('Other Phone', contact.otherPhone),
    field('Street Address', contact.address),
    field('City / Town', contact.cityOrTown),
    field('State / Province', contact.stateOrProvince),
    field('Post Code', contact.postCode),
    field('Country', contact.country),

    section(FileText, 'Official IDs'),
    ...optionalField('NI Number', personalDetails.nationalInsuranceNumber),
    ...optionalField('NHS Number', personalDetails.nhsNumber),
    ...(personalDetails.idDocumentType === 'Passport'
      ? [
          ...optionalField('Passport Number', personalDetails.passportNo),
          ...optionalField(
            'Passport Expiry',
            formatDate(personalDetails.passportExpiry)
          )
        ]
      : []),
    ...(personalDetails.idDocumentType === 'Driving Licence'
      ? [
          ...optionalField(
            'Driving Licence No',
            personalDetails.drivingLicenceNo
          ),
          ...optionalField(
            'Licence Expiry',
            formatDate(personalDetails.drivingLicenceExpiry)
          )
        ]
      : []),

    section(Briefcase, 'Application Context'),
    field('Position Applied', personalDetails.position),
    field('Employment Type', personalDetails.employmentType),
    field('Application Source', personalDetails.source),
    field('Branch', personalDetails.branch),
    field('Application Date', formatDate(personalDetails.applicationDate)),
    field('Available From', formatDate(personalDetails.availableFromDate)),
    field(
      'Is the applicant a British citizen?',
      documents.isBritish ? 'Yes' : 'No'
    ),

    section(Accessibility, 'Health & Adjustments'),
    field(
      'Has Disability?',
      yesWithDetails(demography.hasDisability, demography.disabilityDetails)
    ),
    field(
      'Requires Adjustments?',
      yesWithDetails(
        demography.needsReasonableAdjustment,
        demography.reasonableAdjustmentDetails
      )
    ),

    section(FileCheck, 'Uploaded Documents'),
    ...fileField('Passport', documents.passport),
    ...fileField('DBS Certificate', documents.dbs),
    ...fileField('Right to Work', documents.rightToWork),
    ...fileField('Immigration Status', documents.immigrationStatus),
    ...fileField('Proof of Address', documents.proofOfAddress),
    ...fileField('NI Number / Driving Licence', documents.niDoc),
    ...(Object.values(documents).some(Boolean)
      ? []
      : [{ kind: 'note' as const, text: 'No documents uploaded yet.' }])
  ];
};

const LABEL_CELL_CLASS: Record<ReviewRow['kind'], string> = {
  section: 'py-3 pl-4',
  field:
    'w-[30%] min-w-[150px] border-r bg-gray-50/40 py-3 align-top font-medium text-gray-500',
  note: 'px-4 py-3 text-sm italic text-gray-500'
};

const columnHelper = createGridColumnHelper<ReviewRow>();

const columns = columnHelper.columns([
  columnHelper.display({
    id: 'label',
    // Section headings and notes take the full width
    spanColumns: ({ row }) => (row.original.kind === 'field' ? 1 : Infinity),
    cell: ({ row: { original: row } }) => {
      if (row.kind === 'field') return row.label;
      if (row.kind === 'note') return row.text;
      const Icon = row.icon;
      return (
        <div className="flex items-center gap-2 font-semibold text-gray-900">
          <Icon className="h-4 w-4 text-gray-500" />
          {row.title}
        </div>
      );
    },
    meta: {
      cellProps: ({ row }) => ({
        className: LABEL_CELL_CLASS[row.original.kind as ReviewRow['kind']]
      })
    }
  }),
  columnHelper.display({
    id: 'value',
    cell: ({ row: { original: row } }) =>
      (row.kind === 'field' && row.value) || (
        <span className="italic text-gray-300">Not provided</span>
      ),
    meta: { cellClassName: 'py-3 align-top font-medium text-gray-900' }
  })
]);

const ReviewStep: React.FC<ReviewStepProps> = ({
  formData,
  onSubmit,
  onBack
}) => {
  const { personalDetails = {} } = formData || {};
  const rows = useMemo(() => buildRows(formData), [formData]);

  return (
    <div className="mx-auto w-full duration-500 animate-in fade-in slide-in-from-bottom-4">
      <Card className="overflow-hidden rounded-none border-gray-200 shadow-none">
        {/* --- Header Section (Image & Name) --- */}
        <CardHeader className="flex flex-col items-center border-b bg-white py-8 text-center">
          <div className="relative mb-4 h-28 w-28 overflow-hidden rounded-full border-4 border-gray-100 shadow-sm">
            <img
              src={personalDetails?.image || '/user.png'}
              alt="Profile"
              className="h-full w-full object-cover"
            />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">
            {personalDetails.firstName} {personalDetails.lastName}
          </h1>
        </CardHeader>

        <CardContent className="p-0">
          <div className="">
            <DataGrid
              columns={columns}
              data={rows}
              hideHeader
              rowProps={(row) => ({
                className:
                  row.kind === 'section'
                    ? 'bg-gray-100 hover:bg-gray-100'
                    : 'hover:bg-transparent'
              })}
            />
          </div>
        </CardContent>

        <CardFooter className="flex flex-col-reverse justify-between gap-4 border-t p-0 pt-4 sm:flex-row">
          <Button onClick={onBack} variant={'outline'}>
            Back
          </Button>
          <Button onClick={onSubmit}>Confirm Applicant</Button>
        </CardFooter>
      </Card>
    </div>
  );
};

export default ReviewStep;
