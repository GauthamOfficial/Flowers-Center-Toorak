"use client"

import type { SearchClient } from "instantsearch.js"
import { Configure, InstantSearch } from "react-instantsearch"

import { PRODUCT_INDEX_NAME, searchClient } from "@lib/search-client"
import StoreHits from "@modules/store/components/store-hits"
import StoreRefinements from "@modules/store/components/store-refinements"
import StoreSearchBox from "@modules/store/components/store-search-box"

const PRODUCT_LIMIT = 12

const StoreTemplate = ({ currencyCode }: { currencyCode: string }) => {
  return (
    <div className="content-container pb-20" data-testid="category-container">
      <div className="flex flex-col gap-4 border-b border-[var(--florist-border)] py-12 small:py-16">
        <p className="florist-eyebrow">The collection</p>
        <h1 data-testid="store-page-title" className="florist-heading">Flowers &amp; <em>gifts</em></h1>
        <p className="florist-intro">Seasonal bouquets, arrangements and thoughtful extras, made to order in our studio.</p>
      </div>

      <div className="flex flex-col pt-10 small:flex-row small:items-start small:gap-6">
        <InstantSearch
          indexName={PRODUCT_INDEX_NAME}
          searchClient={searchClient as unknown as SearchClient}
          routing
          future={{ preserveSharedStateOnUnmount: true }}
        >
          <Configure hitsPerPage={PRODUCT_LIMIT} />
          <StoreRefinements currencyCode={currencyCode} />
          <div className="w-full min-w-0">
            <StoreSearchBox />
            <StoreHits
              hitsPerPage={PRODUCT_LIMIT}
              currencyCode={currencyCode}
            />
          </div>
        </InstantSearch>
      </div>
    </div>
  )
}

export default StoreTemplate
