import { POSTING_BLOCK_ID, type PostingBlock } from "../services/companyStatus";

/** Why a company cannot post yet; disabled "Yangi topshiriq" buttons point here. */
export default function CompanyStatusNotice({ block }: { block: PostingBlock }) {
  return (
    <p id={POSTING_BLOCK_ID} className={`notice company-status-notice company-status-${block.status}`}>
      <strong>{block.title}</strong> {block.message}
    </p>
  );
}
