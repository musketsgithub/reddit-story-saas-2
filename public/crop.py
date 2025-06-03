from PIL import Image

def crop_and_resize(input_path, output_path):
    img = Image.open(input_path)
    width, height = img.size

    # Crop center 608x1080
    left = (width - 608) // 2
    top = (height - 1080) // 2
    right = left + 608
    bottom = top + 1080
    cropped_img = img.crop((left, top, right, bottom))

    # Resize to 1080x1920
    resized_img = cropped_img.resize((1080, 1920), Image.LANCZOS)

    resized_img.save(output_path)

# Example usage
crop_and_resize('minecraft.png', 'minecraft.png')
