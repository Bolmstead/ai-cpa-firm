export const defaultAnswers = {
  taxYear: 2025,
  personalInfo: {
    legalName: '',
    preferredName: '',
    dateOfBirth: '',
    ssnLastFour: '',
    phone: '',
    email: '',
    currentAddress: {
      line1: '',
      line2: '',
      city: '',
      state: '',
      zip: ''
    },
    priorYearAddressChanged: false
  },
  filingStatus: {
    status: '',
    spouse: {
      legalName: '',
      dateOfBirth: '',
      ssnLastFour: '',
      email: ''
    }
  },
  dependents: [],
  income: {
    w2Jobs: false,
    selfEmployment: false,
    contract1099: false,
    interestOrDividends: false,
    stockOrCryptoSales: false,
    rentalProperty: false,
    retirementIncome: false,
    unemployment: false,
    socialSecurity: false,
    otherIncomeNotes: ''
  },
  deductionsCredits: {
    studentLoanInterest: false,
    educationExpenses: false,
    childcareExpenses: false,
    medicalExpenses: false,
    charitableContributions: false,
    mortgageInterest: false,
    propertyTaxes: false,
    energyCredits: false,
    evCredit: false,
    otherDeductionNotes: ''
  },
  businessInfo: {
    hasBusinessIncome: false,
    businesses: []
  },
  healthInsurance: {
    hadCoverageAllYear: true,
    marketplacePlan: false,
    received1095A: false,
    hsaContributions: false
  },
  banking: {
    refundMethod: '',
    directDeposit: {
      accountType: '',
      routingNumberLastFour: '',
      accountNumberLastFour: ''
    }
  },
  priorYear: {
    filedLastYear: false,
    agiKnown: false,
    agiAmount: null,
    usedSamePreparer: false
  },
  stateTaxes: {
    statesLivedIn: [],
    statesWorkedIn: [],
    movedDuringYear: false
  },
  documentsExpected: {
    w2: false,
    form1099Nec: false,
    form1099K: false,
    form1099Int: false,
    form1099Div: false,
    form1099B: false,
    form1098: false,
    form1098T: false,
    form1095A: false,
    k1: false,
    other: []
  },
  openQuestions: {
    anythingUnusualThisYear: '',
    noticesFromIrsOrState: '',
    goalsOrConcerns: ''
  },
  consent: {
    informationIsAccurate: false,
    authorizeDocumentReview: false,
    agreeToElectronicCommunication: false
  }
};

export const defaultQuestionnaireTemplate = {
  id: 'individual-2025-v1',
  taxYear: 2025,
  version: 1,
  title: 'Individual Tax Intake - 2025',
  schema: {
    taxYear: 2025,
    defaultAnswers,
    sections: [
      {
        id: 'personal',
        title: 'Personal Information',
        fields: [
          { path: 'personalInfo.legalName', label: 'Legal name', type: 'text', required: true },
          { path: 'personalInfo.preferredName', label: 'Preferred name', type: 'text' },
          { path: 'personalInfo.dateOfBirth', label: 'Date of birth', type: 'date', required: true },
          { path: 'personalInfo.ssnLastFour', label: 'SSN last four', type: 'text', maxLength: 4, required: true },
          { path: 'personalInfo.phone', label: 'Phone', type: 'tel', required: true },
          { path: 'personalInfo.email', label: 'Email', type: 'email', required: true },
          { path: 'personalInfo.currentAddress.line1', label: 'Address line 1', type: 'text', required: true },
          { path: 'personalInfo.currentAddress.line2', label: 'Address line 2', type: 'text' },
          { path: 'personalInfo.currentAddress.city', label: 'City', type: 'text', required: true },
          { path: 'personalInfo.currentAddress.state', label: 'State', type: 'text', required: true },
          { path: 'personalInfo.currentAddress.zip', label: 'ZIP', type: 'text', required: true },
          { path: 'personalInfo.priorYearAddressChanged', label: 'Address changed from prior year', type: 'boolean' }
        ]
      },
      {
        id: 'filing',
        title: 'Filing Status',
        fields: [
          {
            path: 'filingStatus.status',
            label: 'Filing status',
            type: 'select',
            required: true,
            options: ['Single', 'Married filing jointly', 'Married filing separately', 'Head of household', 'Qualifying surviving spouse']
          },
          { path: 'filingStatus.spouse.legalName', label: 'Spouse legal name', type: 'text' },
          { path: 'filingStatus.spouse.dateOfBirth', label: 'Spouse date of birth', type: 'date' },
          { path: 'filingStatus.spouse.ssnLastFour', label: 'Spouse SSN last four', type: 'text', maxLength: 4 },
          { path: 'filingStatus.spouse.email', label: 'Spouse email', type: 'email' }
        ]
      },
      {
        id: 'dependents',
        title: 'Dependents',
        fields: [
          {
            path: 'dependents',
            label: 'Dependent',
            type: 'repeater',
            fields: [
              { path: 'legalName', label: 'Legal name', type: 'text', required: true },
              { path: 'relationship', label: 'Relationship', type: 'text', required: true },
              { path: 'dateOfBirth', label: 'Date of birth', type: 'date', required: true },
              { path: 'ssnLastFour', label: 'SSN last four', type: 'text', maxLength: 4 },
              { path: 'monthsLivedWithYou', label: 'Months lived with you', type: 'number', min: 0, max: 12 },
              { path: 'student', label: 'Student', type: 'boolean' },
              { path: 'disabled', label: 'Disabled', type: 'boolean' },
              { path: 'childcareExpenses', label: 'Childcare expenses', type: 'boolean' }
            ]
          }
        ]
      },
      {
        id: 'income',
        title: 'Income',
        fields: [
          { path: 'income.w2Jobs', label: 'W-2 employment', type: 'boolean' },
          { path: 'income.selfEmployment', label: 'Self-employment', type: 'boolean' },
          { path: 'income.contract1099', label: '1099 contract work', type: 'boolean' },
          { path: 'income.interestOrDividends', label: 'Interest or dividends', type: 'boolean' },
          { path: 'income.stockOrCryptoSales', label: 'Stock or crypto sales', type: 'boolean' },
          { path: 'income.rentalProperty', label: 'Rental property', type: 'boolean' },
          { path: 'income.retirementIncome', label: 'Retirement income', type: 'boolean' },
          { path: 'income.unemployment', label: 'Unemployment', type: 'boolean' },
          { path: 'income.socialSecurity', label: 'Social Security', type: 'boolean' },
          { path: 'income.otherIncomeNotes', label: 'Other income notes', type: 'textarea' }
        ]
      },
      {
        id: 'deductions',
        title: 'Deductions & Credits',
        fields: [
          { path: 'deductionsCredits.studentLoanInterest', label: 'Student loan interest', type: 'boolean' },
          { path: 'deductionsCredits.educationExpenses', label: 'Education expenses', type: 'boolean' },
          { path: 'deductionsCredits.childcareExpenses', label: 'Childcare expenses', type: 'boolean' },
          { path: 'deductionsCredits.medicalExpenses', label: 'Medical expenses', type: 'boolean' },
          { path: 'deductionsCredits.charitableContributions', label: 'Charitable contributions', type: 'boolean' },
          { path: 'deductionsCredits.mortgageInterest', label: 'Mortgage interest', type: 'boolean' },
          { path: 'deductionsCredits.propertyTaxes', label: 'Property taxes', type: 'boolean' },
          { path: 'deductionsCredits.energyCredits', label: 'Energy credits', type: 'boolean' },
          { path: 'deductionsCredits.evCredit', label: 'EV credit', type: 'boolean' },
          { path: 'deductionsCredits.otherDeductionNotes', label: 'Other deduction notes', type: 'textarea' }
        ]
      },
      {
        id: 'business',
        title: 'Business & Self-Employment',
        fields: [
          { path: 'businessInfo.hasBusinessIncome', label: 'Has business income', type: 'boolean' },
          {
            path: 'businessInfo.businesses',
            label: 'Business',
            type: 'repeater',
            fields: [
              { path: 'name', label: 'Business name', type: 'text' },
              { path: 'entityType', label: 'Entity type', type: 'select', options: ['Sole proprietor', 'Single-member LLC', 'Partnership', 'S corporation', 'C corporation', 'Other'] },
              { path: 'einLastFour', label: 'EIN last four', type: 'text', maxLength: 4 },
              { path: 'industry', label: 'Industry', type: 'text' },
              { path: 'accountingMethod', label: 'Accounting method', type: 'select', options: ['Cash', 'Accrual', 'Unsure'] },
              { path: 'grossRevenue', label: 'Gross revenue', type: 'number', min: 0 },
              { path: 'expensesSummary.advertising', label: 'Advertising', type: 'number', min: 0 },
              { path: 'expensesSummary.supplies', label: 'Supplies', type: 'number', min: 0 },
              { path: 'expensesSummary.travelMeals', label: 'Travel and meals', type: 'number', min: 0 },
              { path: 'expensesSummary.other', label: 'Other expenses', type: 'number', min: 0 },
              { path: 'homeOffice', label: 'Home office', type: 'boolean' },
              { path: 'vehicleUse', label: 'Vehicle use', type: 'boolean' }
            ]
          }
        ]
      },
      {
        id: 'health',
        title: 'Health Insurance',
        fields: [
          { path: 'healthInsurance.hadCoverageAllYear', label: 'Covered all year', type: 'boolean' },
          { path: 'healthInsurance.marketplacePlan', label: 'Marketplace plan', type: 'boolean' },
          { path: 'healthInsurance.received1095A', label: 'Received Form 1095-A', type: 'boolean' },
          { path: 'healthInsurance.hsaContributions', label: 'HSA contributions', type: 'boolean' }
        ]
      },
      {
        id: 'stateTaxes',
        title: 'State Taxes',
        fields: [
          { path: 'stateTaxes.statesLivedIn', label: 'States lived in', type: 'taglist' },
          { path: 'stateTaxes.statesWorkedIn', label: 'States worked in', type: 'taglist' },
          { path: 'stateTaxes.movedDuringYear', label: 'Moved during the year', type: 'boolean' }
        ]
      },
      {
        id: 'banking',
        title: 'Refund & Payment',
        fields: [
          { path: 'banking.refundMethod', label: 'Refund method', type: 'select', options: ['Direct deposit', 'Paper check', 'Apply to next year', 'Unsure'] },
          { path: 'banking.directDeposit.accountType', label: 'Account type', type: 'select', options: ['Checking', 'Savings'] },
          { path: 'banking.directDeposit.routingNumberLastFour', label: 'Routing number last four', type: 'text', maxLength: 4 },
          { path: 'banking.directDeposit.accountNumberLastFour', label: 'Account number last four', type: 'text', maxLength: 4 }
        ]
      },
      {
        id: 'priorYear',
        title: 'Prior Year',
        fields: [
          { path: 'priorYear.filedLastYear', label: 'Filed last year', type: 'boolean' },
          { path: 'priorYear.agiKnown', label: 'Prior-year AGI known', type: 'boolean' },
          { path: 'priorYear.agiAmount', label: 'Prior-year AGI', type: 'number', min: 0 },
          { path: 'priorYear.usedSamePreparer', label: 'Used same preparer', type: 'boolean' }
        ]
      },
      {
        id: 'documents',
        title: 'Documents Expected',
        fields: [
          { path: 'documentsExpected.w2', label: 'W-2', type: 'boolean' },
          { path: 'documentsExpected.form1099Nec', label: '1099-NEC', type: 'boolean' },
          { path: 'documentsExpected.form1099K', label: '1099-K', type: 'boolean' },
          { path: 'documentsExpected.form1099Int', label: '1099-INT', type: 'boolean' },
          { path: 'documentsExpected.form1099Div', label: '1099-DIV', type: 'boolean' },
          { path: 'documentsExpected.form1099B', label: '1099-B', type: 'boolean' },
          { path: 'documentsExpected.form1098', label: '1098 mortgage', type: 'boolean' },
          { path: 'documentsExpected.form1098T', label: '1098-T tuition', type: 'boolean' },
          { path: 'documentsExpected.form1095A', label: '1095-A', type: 'boolean' },
          { path: 'documentsExpected.k1', label: 'K-1', type: 'boolean' },
          { path: 'documentsExpected.other', label: 'Other expected documents', type: 'taglist' }
        ]
      },
      {
        id: 'openQuestions',
        title: 'Open Questions',
        fields: [
          { path: 'openQuestions.anythingUnusualThisYear', label: 'Anything unusual this year', type: 'textarea' },
          { path: 'openQuestions.noticesFromIrsOrState', label: 'IRS or state notices', type: 'textarea' },
          { path: 'openQuestions.goalsOrConcerns', label: 'Goals or concerns', type: 'textarea' }
        ]
      },
      {
        id: 'consent',
        title: 'Consent',
        fields: [
          { path: 'consent.informationIsAccurate', label: 'Information is accurate', type: 'boolean', requiredTrue: true },
          { path: 'consent.authorizeDocumentReview', label: 'Authorize document review', type: 'boolean', requiredTrue: true },
          { path: 'consent.agreeToElectronicCommunication', label: 'Agree to electronic communication', type: 'boolean', requiredTrue: true }
        ]
      }
    ]
  }
};
