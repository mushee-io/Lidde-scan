import { rpc } from "../../lib/network-server";
import { indexed } from "../../lib/indexer-server";
import { actualFee } from "../../lib/account.mjs";
import { allowLookup } from "../../lib/rate-limit";
export const dynamic = "force-dynamic";
export async function GET(req) {
  const hash = new URL(req.url).searchParams.get("hash");
  if (!/^0x[\da-f]{64}$/i.test(hash || ""))
    return Response.json(
      { error: "Invalid transaction hash" },
      { status: 400 },
    );
  try {
    if (!(await allowLookup(req)))
      return Response.json(
        { error: "Too many transaction requests" },
        { status: 429, headers: { "Retry-After": "60" } },
      );
    if ((await rpc("eth_chainId", [], 300)) !== "0x1205")
      throw Error("Wrong network");
    const [tx, receipt, index] = await Promise.all([
      rpc("eth_getTransactionByHash", [hash]),
      rpc("eth_getTransactionReceipt", [hash]),
      indexed("/transactions/" + hash).catch(() => null),
    ]);
    if (!tx)
      return Response.json({ error: "Transaction not found" }, { status: 404 });
    let block = null,
      confirmations = null;
    if (receipt?.blockNumber) {
      const [b, head] = await Promise.all([
        rpc("eth_getBlockByNumber", [receipt.blockNumber, false]),
        rpc("eth_blockNumber"),
      ]);
      if (b?.hash !== receipt.blockHash || tx.blockHash !== receipt.blockHash)
        throw Error("Reorganised receipt");
      block = b;
      confirmations = (
        BigInt(head) -
        BigInt(receipt.blockNumber) +
        1n
      ).toString();
    }
    const effective =
      receipt?.effectiveGasPrice ??
      (!tx.type || tx.type === "0x0" ? tx.gasPrice : null);
    const matching =
      index &&
      receipt &&
      index.block_number != null &&
      BigInt(index.block_number) === BigInt(receipt.blockNumber)
        ? index
        : null;
    return Response.json(
      {
        hash: tx.hash,
        status:
          receipt?.status === "0x1"
            ? "success"
            : receipt?.status === "0x0"
              ? "failed"
              : receipt
                ? "unknown"
                : "pending",
        block_number: receipt?.blockNumber
          ? BigInt(receipt.blockNumber).toString()
          : null,
        block_hash: receipt?.blockHash ?? null,
        confirmations,
        timestamp: block?.timestamp
          ? new Date(Number(BigInt(block.timestamp)) * 1000).toISOString()
          : null,
        from: tx.from,
        to: tx.to,
        created_contract: receipt?.contractAddress ?? null,
        value: BigInt(tx.value).toString(),
        gas_limit: BigInt(tx.gas).toString(),
        gas_used: receipt?.gasUsed ? BigInt(receipt.gasUsed).toString() : null,
        gas_price: tx.gasPrice ? BigInt(tx.gasPrice).toString() : null,
        effective_gas_price: effective ? BigInt(effective).toString() : null,
        fee: receipt ? actualFee(receipt.gasUsed, effective) : null,
        nonce: BigInt(tx.nonce).toString(),
        type: tx.type ? BigInt(tx.type).toString() : "0",
        input: tx.input,
        decoded_input: matching?.decoded_input ?? null,
        method: matching?.method ?? null,
        transaction_types: matching?.transaction_types ?? [],
        token_transfers: matching?.token_transfers ?? null,
        token_transfers_overflow: matching?.token_transfers_overflow ?? null,
        logs: receipt?.logs ?? null,
        revert_reason: matching?.revert_reason ?? null,
        updated_at: new Date().toISOString(),
        sources: {
          receipt: "VeryChain RPC",
          decoded_input: matching ? "VeryScan" : "unavailable",
        },
        limitations:
          "Decoded input and token labels are upstream indexed metadata. Logs and fee are taken from the canonical RPC receipt.",
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return Response.json(
      {
        error:
          "Transaction data temporarily unavailable or reorganising. Retry shortly.",
      },
      { status: 503 },
    );
  }
}
