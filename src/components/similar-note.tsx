/** Above the results of a search where nothing fits as typed. */
export const SimilarNote = ({ text }: { text: string }) => (
  <p className="text-body-md wrap-anywhere">
    Nothing matches “{text}” exactly, but this is similar.
  </p>
);
