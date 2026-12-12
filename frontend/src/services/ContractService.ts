/**
 * Contract Service
 * Handles all API calls related to the contract explainer feature
 */

import { OpenAPI } from "@/client"
import { request } from "@/client/core/request"
import type {
  ContractAnalysis,
  ContractAnalysisListResponse,
  ContractSharedPreview,
} from "@/models/contract"
import { PATHS } from "./common/Paths"
import { transformKeys } from "./common/transformKeys"

/******************************************************************************
                              Service
******************************************************************************/

class ContractServiceClass {
  /**
   * Upload a PDF and receive an AI clause-by-clause analysis
   */
  async analyzeContract(file: File): Promise<ContractAnalysis> {
    const response = await request<Record<string, unknown>>(OpenAPI, {
      method: "POST",
      url: PATHS.CONTRACTS.ANALYZE,
      formData: { file },
      mediaType: "multipart/form-data",
    })
    return transformKeys<ContractAnalysis>(response)
  }

  /**
   * Analyze pasted contract text and receive an AI clause-by-clause analysis
   */
  async analyzeContractText(text: string): Promise<ContractAnalysis> {
    const response = await request<Record<string, unknown>>(OpenAPI, {
      method: "POST",
      url: PATHS.CONTRACTS.ANALYZE_TEXT,
      body: { text },
      mediaType: "application/json",
    })
    return transformKeys<ContractAnalysis>(response)
  }

  /**
   * List the current user's contract analyses
   */
  async listAnalyses(
    page = 1,
    pageSize = 20,
  ): Promise<ContractAnalysisListResponse> {
    const response = await request<Record<string, unknown>>(OpenAPI, {
      method: "GET",
      url: PATHS.CONTRACTS.LIST,
      query: { page, page_size: pageSize },
    })
    return transformKeys<ContractAnalysisListResponse>(response)
  }

  /**
   * Get a specific contract analysis by ID
   */
  async getAnalysis(analysisId: string): Promise<ContractAnalysis> {
    const response = await request<Record<string, unknown>>(OpenAPI, {
      method: "GET",
      url: PATHS.CONTRACTS.DETAIL(analysisId),
    })
    return transformKeys<ContractAnalysis>(response)
  }

  /**
   * Permanently delete a contract analysis (also disables its share link)
   */
  async deleteAnalysis(analysisId: string): Promise<void> {
    await request<void>(OpenAPI, {
      method: "DELETE",
      url: PATHS.CONTRACTS.DETAIL(analysisId),
    })
  }

  /**
   * Generate a shareable link for a contract analysis
   */
  async shareAnalysis(analysisId: string): Promise<ContractAnalysis> {
    const response = await request<Record<string, unknown>>(OpenAPI, {
      method: "POST",
      url: PATHS.CONTRACTS.SHARE(analysisId),
    })
    return transformKeys<ContractAnalysis>(response)
  }

  /**
   * Write a saved analysis again in the app's current language
   */
  async reanalyzeAnalysis(analysisId: string): Promise<ContractAnalysis> {
    const response = await request<Record<string, unknown>>(OpenAPI, {
      method: "POST",
      url: PATHS.CONTRACTS.REANALYZE(analysisId),
    })
    return transformKeys<ContractAnalysis>(response)
  }

  /**
   * Retrieve a shared contract analysis by share_id (no auth)
   */
  async getSharedAnalysis(shareId: string): Promise<ContractSharedPreview> {
    const response = await request<Record<string, unknown>>(OpenAPI, {
      method: "GET",
      url: PATHS.CONTRACTS.SHARED(shareId),
    })
    return transformKeys<ContractSharedPreview>(response)
  }
}

/******************************************************************************
                              Export
******************************************************************************/

export const ContractService = new ContractServiceClass()
