import { ref } from "vue";
import { useRouter } from "vue-router";
import { toast } from "vue3-toastify";
import { useCartStore } from "@/store/cartStore";

/**
 * "Order entire list": puts every product of the list into the cart and opens it,
 * so the normal cart → checkout flow places the order.
 */
export function useOrderList() {
  const router = useRouter();
  const cartStore = useCartStore();
  const orderingId = ref("");

  const orderList = async (card) => {
    const items = (card.items || []).filter((i) => i.product_id);
    if (!items.length) {
      toast.info("This list is empty. Add some products first.");
      return;
    }
    orderingId.value = card._id;
    let added = 0;
    try {
      for (const item of items) {
        const p = item.product_id;
        await cartStore.addItem({
          product_id: p._id,
          quantity: item.quantity,
          ...(item.variant?.name ? { variant: item.variant } : {}),
          product: { id: p._id, title: p.title, price: p.price, final_price: p.final_price, image_url: p.image_url, business_id: p.business_id },
        });
        added += 1;
      }
      toast.success(`${card.name} added to your cart`);
      router.push("/home/cart");
    } catch (e) {
      toast.error(
        added
          ? `Only ${added} of ${items.length} products were added. ${e?.response?.data?.message || ""}`.trim()
          : e?.response?.data?.message || "Could not add the list to your cart"
      );
    } finally {
      orderingId.value = "";
    }
  };

  return { orderingId, orderList };
}
